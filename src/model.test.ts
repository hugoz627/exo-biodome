import { describe, expect, it } from 'vitest'
import {
  Archive,
  Climate,
  TAU,
  V,
  constrain,
  entries,
  floor,
  flock,
  frame,
  ground,
  home,
  hours,
  nest,
  pool,
  presets,
  randomStream,
  storageKey,
  trunks,
  views,
  type Agent,
} from './model'

describe('环境联动', () => {
  it('时段影响天光、晨昏和发光强度', () => {
    const c = new Climate()
    expect(c.light).toBe(0)
    const night = c.power
    hours.forEach((hour, i) => {
      c.hour = hour
      expect(c.label).toBe(presets[i])
    })
    c.hour = 12
    expect(c.light).toBe(1)
    expect(c.power).toBeLessThan(night)
    c.hour = 18
    expect(c.dawn).toBeCloseTo(1)
    expect(c.label).toBe('余晖薄暮')
    c.hour = 7
    expect(c.light).toBeGreaterThan(0)
    expect(c.light).toBeLessThan(1)
  })
  it('沙暴优先显示受击，脉冲衰减后回落至原强度', () => {
    const c = new Climate()
    c.glow = 0.4
    c.pulse = 1
    c.weather = 1
    expect(c.shield).toBe('护盾受击')
    c.weather = 2
    expect(c.shield).toBe('脉冲扩散')
    const before = c.power
    c.update(0.88)
    expect(c.power).toBeLessThan(before)
    c.update(2)
    expect(c.power).toBeCloseTo(0.4)
    expect(c.shield).toBe('护盾稳定')
  })
})

describe('光鳐群游', () => {
  const pair = (gap: number) =>
    [-1, 1].map((s) => ({ p: nest.clone().add(V((s * gap) / 2)), v: V(0, 0, 1) }))
  it('近邻互斥，远邻聚拢并趋向相同速度', () => {
    const near = pair(0.26)
    flock(near, 0.1)
    expect(near[0].v.x).toBeLessThan(0)
    const far = pair(2.3)
    far[0].v.z = 0.7
    far[1].v.z = 1.3
    flock(far, 0.1)
    expect(far[0].v.x).toBeGreaterThan(0)
    expect(far[1].v.z - far[0].v.z).toBeLessThan(0.6)
  })
  it('扫描诱导群体改变方向，持续离群吸引也不会飞出穹顶', () => {
    const rand = randomStream(731)
    const group: Agent[] = Array.from({ length: 24 }, () => ({
      p: nest.clone().add(V(rand(), rand(), rand())),
      v: V(0.73, 0, 0),
    }))
    const single = pair(0).slice(0, 1)
    flock(single, 0.12, nest.clone().add(V(3)))
    expect(single[0].v.x).toBeGreaterThan(0)
    let max = 0
    for (let i = 0; i < 440; i++) {
      flock(group, 0.063, V(-24, 20, 26))
      for (const { p, v } of group) {
        max = Math.max(max, (p.x * p.x + p.z * p.z) / 324 + (p.y * p.y) / 13.8 ** 2)
        expect(v.length()).toBeLessThanOrEqual(1.661)
        expect(p.y).toBeGreaterThan(2.4)
      }
    }
    expect(max).toBeLessThan(1)
  })
})

describe('漫步地形和碰撞', () => {
  it('环道与连桥高度一致，池底低于水面，地形连续过渡', () => {
    expect(floor(0, 6)).toBeCloseTo(0.52)
    expect(floor(7.2, 9.6)).toBeCloseTo(0.52)
    expect(ground(pool.x, pool.z)).toBeLessThan(0)
    let slope = 0
    for (let x = -14; x < 14; x += 0.04)
      slope = Math.max(slope, Math.abs(floor(x, 0.71 * x) - floor(x + 0.04, 0.71 * x)))
    expect(slope).toBeLessThan(0.14)
  })
  it('外圈任意方向都限制在盾内，脚底贴地且视点避开塔身与菌柄', () => {
    for (let i = 0; i < 120; i++) {
      const a = (i * TAU) / 120
      const p = constrain(V(Math.cos(a) * 40, -99, Math.sin(a) * 40))
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(15.781)
      expect(p.y).toBeCloseTo(floor(p.x, p.z) + 1.57)
    }
    expect(constrain(V()).x).toBeGreaterThan(2)
    for (const [x, z] of trunks) {
      const p = constrain(V(x, 0, z))
      expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.89)
    }
  })
  it('沿对角线连续行走时可滑过障碍并在外缘限位', () => {
    const p = constrain(V(0, 0, 12))
    for (let i = 0; i < 640; i++) {
      const last = p.clone()
      constrain(p.add(V(0.047, 0, -0.064)))
      expect(Math.hypot(last.x - p.x, last.z - p.z)).toBeLessThan(0.12)
    }
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(15.78)
  })
})

describe('图鉴存储', () => {
  it('跨实例恢复、重复扫描去重并拒绝无效编号', () => {
    const data = new Map<string, string>()
    const storage = () => ({
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    })
    const archive = new Archive(storage)
    expect(archive.scan(-1)).toBe(false)
    entries.forEach((_, i) => expect(archive.scan(i)).toBe(true))
    expect(data.has(storageKey)).toBe(true)
    const restored = new Archive(storage)
    expect(restored.scan(1)).toBe(false)
    expect(restored.ids.size).toBe(8)
  })
  it('损坏、不可访问和写满时仍保留本次扫描', () => {
    for (const store of [
      () => {
        throw Error('Storage denied')
      },
      () => ({
        getItem: () => '{',
        setItem: () => {
          throw Error('Quota')
        },
      }),
    ]) {
      const archive = new Archive(store)
      expect(archive.scan(2)).toBe(true)
      expect(archive.persisted).toBe(false)
      expect(archive.ids.has(2)).toBe(true)
    }
  })
})

describe('循环导览', () => {
  it('按区域切换字幕，并准确经过四个镜头', () => {
    views.forEach(([eye, aim], i) => {
      const pose = frame((i + 1) * 10)
      expect(pose.zone).toBe(i)
      expect(pose.eye.distanceTo(eye)).toBeCloseTo(0)
      expect(pose.aim.distanceTo(aim)).toBeCloseTo(0)
    })
    expect(frame(50).eye.distanceTo(home[0])).toBeCloseTo(0)
  })
  it('插值跨段连续，视线不会零长或扎入地面', () => {
    let maxStep = 0
    for (let i = 1; i <= 2500; i++) {
      const { eye, aim } = frame(i * 0.02)
      maxStep = Math.max(maxStep, eye.distanceTo(frame((i - 1) * 0.02).eye))
      expect(eye.distanceTo(aim)).toBeGreaterThan(2)
      expect(eye.y).toBeGreaterThan(floor(eye.x, eye.z) + 0.5)
    }
    expect(maxStep).toBeLessThan(0.25)
  })
})
