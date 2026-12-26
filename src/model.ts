import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const TAU = 2 * Math.PI
export const { clamp, lerp, smoothstep } = MathUtils

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const presets = ['黎明微光', '双星正午', '荧光极夜']
export const hours = [6, 12, 0]
export const weatherNames = ['平稳生态', '离子沙暴', '荧光孢子雨']
export class Climate {
  hour = 0
  weather = 0
  glow = 1
  activity = 1
  pulse = 0
  get sun() {
    return Math.sin(((this.hour - 6) * TAU) / 24)
  }
  get light() {
    return smoothstep(this.sun, -0.24, 0.85)
  }
  get dawn() {
    return 1 - smoothstep(Math.abs(this.sun), 0, 0.52)
  }
  get label() {
    return this.dawn > 0.33 ? (this.hour < 12 ? presets[0] : '余晖薄暮') : presets[+(this.sun < 0) + 1]
  }
  get storm() {
    return this.weather === 1
  }
  get shield() {
    return this.storm ? '护盾受击' : this.pulse > 0 ? '脉冲扩散' : '护盾稳定'
  }
  get power() {
    return this.glow * (1 - this.light * 0.36) + this.pulse * 1.4
  }
  update(dt: number) {
    this.pulse = Math.max(0, this.pulse - dt * 0.42)
  }
}

export const zones = ['荧光伞菌林', '晶簇灵泉池', '低重力浮空岩坪', '中央生态核塔']
export const entries = [
  ['潮汐伞菌', 0, '真菌', '伞褶中的发光菌丝随气压舒展。受到触碰时，菌盖会将一圈蓝色孢子送入上升气流。'],
  [
    '星纱光鳐',
    0,
    '浮游动物',
    '薄如星纱的双翼捕捉温差产生的微风。它们会跟随同伴转向，结群追逐新鲜孢子。',
  ],
  ['棱光石英', 1, '矿物', '富含钒的六棱晶体将地热转化为紫光。相邻晶体以短暂的闪光交换振动。'],
  ['雾生泉眼', 1, '共生菌群', '泉底菌毯以硫为食。热流冲破水面时，休眠的孢子会搭乘水雾离开泉池。'],
  ['逆磁岩岛', 2, '悬浮地貌', '锥形岩芯与地底矿脉磁极相斥。岩岛高度的微小变化，记录着双星的引力潮汐。'],
  ['逐风绒球', 2, '风媒植物', '银白色绒毛收集游离电荷。成熟的种球沿磁力线飘移，直到落在另一座岩岛上。'],
  [
    '螺旋之心',
    3,
    '循环装置',
    '两股反向的等离子流为穹顶供能。环带将富氧空气送回林下，为下一次呼吸做准备。',
  ],
  [
    '蜂巢光盾',
    -1,
    '防御系统',
    '晶格感知带电尘埃，在撞击点快速重排。蓝色波纹将多余的能量分散到相邻锚桩。',
  ],
] as const
export const storageKey = 'exo-biodome.v1.archive'
type Store = Pick<Storage, 'getItem' | 'setItem'>
export class Archive {
  ids = new Set<number>()
  persisted = true
  constructor(private storage: () => Store = () => localStorage) {
    try {
      const data: unknown = JSON.parse(storage().getItem(storageKey) ?? '[]')
      if (Array.isArray(data))
        for (const id of data) if (entries[id] && Number.isInteger(id)) this.ids.add(id)
    } catch {
      this.persisted = false
    }
  }
  scan(id: number) {
    if (!Number.isInteger(id) || !entries[id] || this.ids.has(id)) return false
    this.ids.add(id)
    try {
      this.storage().setItem(storageKey, JSON.stringify([...this.ids]))
    } catch {
      this.persisted = false
    }
    return true
  }
}

export const pool = V(6.75, 0, 5.65)
export function ground(x: number, z: number) {
  const path = Math.min(Math.abs(Math.hypot(x, z) - 12), Math.abs(x), Math.abs(z))
  const bank = smoothstep(Math.hypot(x - pool.x, z - pool.z), 3.35, 4.6)
  const hills =
    0.47 +
    0.28 * Math.sin(0.7 * x + z) +
    0.19 * Math.sin(1.6 * x - 0.69 * z) +
    0.1 * Math.cos(2.8 * z + x)
  return lerp(-0.38, 0.03 + hills * smoothstep(path, 0.86, 3.7), bank)
}
export function floor(x: number, z: number) {
  const path = Math.min(Math.abs(Math.hypot(x, z) - 12), Math.abs(x), Math.abs(z))
  return Math.max(0.12, ground(x, z), 0.52 * (1 - smoothstep(path, 0.89, 1.7)))
}
export const trunks = [
  [-8, 3.7, 6.7, 2.62],
  [-5, 5.95, 4.22, 1.84],
  [-9.15, 6.57, 3.6, 1.53],
  [-4.85, 2.6, 5.37, 1.79],
  [-12.6, 2.6, 4.45, 1.68],
  [-6.92, 8.8, 2.5, 1.18],
  [-9.5, -4.3, 4.9, 2.16],
  [-6.3, -6.1, 6.27, 2.3],
  [-4.3, -3.2, 3.9, 1.57],
]
export const spires = [
  [8.7, 2.54, 5.6, 1.07],
  [5.22, 2.23, 3.9, 0.86],
  [9.15, 4.89, 3.15, 0.8],
  [3.05, 6.45, 2.18, 0.52],
  [7.79, 6.99, 1.78, 0.47],
  [13.83, -3.7, 3.41, 0.68],
]
export const islands = [
  [5, -4.65, 7.55, 2.44],
  [10.3, -3.1, 6.02, 1.79],
  [1.75, -9.45, 5.46, 1.66],
  [8.25, -9.2, 5.03, 1.28],
]
const obstacles = [
  [0, 0, 2.36],
  [0, 16.3, 2.2],
  ...trunks.map(([x, z]) => [x, z, 0.92]),
  ...spires.map(([x, z, , r]) => [x, z, r * 1.56 + 0.28]),
  // 岩岛的锥底高于漫步视点，允许从下方通行。
]
export function constrain(pos: Vector3) {
  for (let step = 0; step < 3; step++) {
    for (const [x, z, r] of obstacles) {
      const dx = pos.x - x,
        dz = pos.z - z,
        d = Math.hypot(dx, dz)
      if (d < r) {
        pos.x = x + (d ? dx / d : 1) * r
        pos.z = z + (d ? dz / d : 0) * r
      }
    }
    const factor = Math.min(1, 15.78 / Math.hypot(pos.x, pos.z))
    pos.x *= factor
    pos.z *= factor
  }
  pos.y = floor(pos.x, pos.z) + 1.57
  return pos
}

export type Agent = { p: Vector3; v: Vector3 }
export const nest = V(-7.8, 5.35, 5.4)
export function flock(agents: Agent[], dt: number, lure?: Vector3) {
  const velocities = agents.map(({ p, v }, i) => {
    const alignment = V(),
      cohesion = V(),
      avoidance = V()
    let n = 0
    for (const other of agents) {
      const d = p.distanceToSquared(other.p)
      if (d > 8 || other.p === p) continue
      n++
      alignment.add(other.v)
      cohesion.add(other.p)
      if (d < 1.8) avoidance.addScaledVector(V().subVectors(p, other.p), 2.3 / (d + 0.03))
    }
    const accel = avoidance
    if (n)
      accel
        .addScaledVector(alignment.divideScalar(n).sub(v), 0.8)
        .addScaledVector(cohesion.divideScalar(n).sub(p), 0.37)
    const offset = p.clone().sub(nest)
    accel.addScaledVector(offset, -0.05 - Math.max(0, offset.length() - 3.6) * 0.85)
    accel.addScaledVector(V(-offset.z, Math.sin(i + p.x), offset.x), 0.24)
    if (lure) accel.addScaledVector(lure.clone().sub(p), 0.72)
    return v.clone().addScaledVector(accel, dt).clampLength(0.52, 1.66)
  })
  agents.forEach(({ p, v }, i) => {
    v.copy(velocities[i])
    p.addScaledVector(v, dt).sub(nest).clampLength(0, 5).add(nest)
    p.y = clamp(p.y, 2.45, 8.5)
    p.y = Math.min(p.y, 13.6 * Math.sqrt(1 - Math.min(0.99, (p.x * p.x + p.z * p.z) / 324)) - 0.48)
  })
}

// 每组坐标分别指定眼睛位置和注视点
export const views = [
  [V(-2.25, 4.16, 12.62), V(-7.25, 4.31, 4.3)],
  [V(5.15, 4.66, 12.47), V(6.75, 1.75, 5.41)],
  [V(12.2, 8.31, 3.25), V(5.6, 6.27, -5.16)],
  [V(-1.28, 4.71, 12.43), V(0, 5.42, 0)],
]
export const home = [V(0, 10.8, 51), V(0, 5.7, 0)]
const tour = [
  home,
  [V(-9, 9, 21), V(-4, 4, 3)],
  views[0],
  [V(-0.8, 2.8, 10.3), V(0, 3, 2)],
  views[1],
  [V(12.8, 5, 8.5), V(9, 3, 1)],
  views[2],
  [V(4.6, 8.8, 3.7), V(-1, 6, 0)],
  views[3],
  [V(-15, 8, 17), V(0, 5, 0)],
]
const tracks = [0, 1].map(
  (i) =>
    new CatmullRomCurve3(
      tour.map((v) => v[i]),
      true,
    ),
)
export function frame(seconds: number) {
  const t = (seconds % 50) / 50
  const segment = Math.floor((t * 5 + 0.5) % 5)
  return { eye: tracks[0].getPoint(t), aim: tracks[1].getPoint(t), zone: segment - 1 }
}
