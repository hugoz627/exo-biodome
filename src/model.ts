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

export const zones = ['荧光巨菌林海', '晶簇灵泉湖', '磁浮岩峰峡谷', '中央生态核塔']
export const entries = [
  ['潮汐伞菌', 0, '真菌', '伞褶中的发光菌丝随气压舒展。受到触碰时，菌盖会将一圈蓝色孢子送入上升气流。'],
  ['星纱光鳐', 0, '浮游动物', '薄如星纱的双翼捕捉温差产生的微风。它们会跟随同伴转向，结群追逐新鲜孢子。'],
  ['棱光石英', 1, '矿物', '富含钒的六棱晶体将地热转化为紫光。相邻晶体以短暂的闪光交换振动。'],
  ['雾生泉眼', 1, '共生菌群', '泉底菌毯以硫为食。热流冲破水面时，休眠的孢子会搭乘水雾离开泉池。'],
  ['逆磁岩岛', 2, '悬浮地貌', '锥形岩芯与地底矿脉磁极相斥。岩岛高度的微小变化，记录着双星的引力潮汐。'],
  ['逐风绒球', 2, '风媒植物', '银白色绒毛收集游离电荷。成熟的种球沿磁力线飘移，直到落在另一座岩岛上。'],
  ['螺旋之心', 3, '循环装置', '两股反向的等离子流为穹顶供能。环带将富氧空气送回林下，为下一次呼吸做准备。'],
  ['蜂巢光盾', -1, '防御系统', '晶格感知带电尘埃，在撞击点快速重排。蓝色波纹将多余的能量分散到相邻锚桩。'],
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

export const radius = 106,
  crown = 94,
  boundary = 100,
  eyeLevel = 1.65
export const speed = (boost: boolean) => (boost ? 18 : 7)
export const pool = V(51, 0, 36)
export const trunks = [
  [-47, 22, 26, 10.7],
  [-41, 40, 18, 7.8],
  [-60, 35, 29, 11.5],
  [-31, 23, 14, 6.8],
  [-21, 34, 22, 8.7],
  [-63, 9, 20, 9.7],
  [-39, 57, 25, 10.1],
  [-56, 66, 13, 5.6],
  [-27, 66, 11, 4.7],
  [-13, 62, 12, 5.1],
  [-77, 29, 20, 9.7],
  [-74, 46, 15, 6],
  [-47, -12, 24, 10],
  [-32, -14, 18, 8],
  [-67, -24, 26, 11],
  [-87, -9, 16, 7],
  [-86, 12, 12, 5],
  [-53, 49, 12, 5],
  [-57, 19, 11, 5],
  [-35, 10, 9, 4.5],
  [-47, 32, 8, 4.3],
  [-33, 51, 7, 3.9],
  [-24, 14, 9, 4],
  [-69, -10, 12, 5],
  [-15, 23, 7, 3.9],
  [-13, 43, 9, 4],
  [-59, 42, 10, 5],
  [-45, -24, 9, 4],
  [-20, -9, 11, 5],
  [-76, -36, 13, 6],
  [-71, 19, 8, 4],
]
export const spires = [
  [30, 22, 16, 3.1],
  [38, 12, 10, 2.3],
  [69, 19, 21, 3.5],
  [80, 33, 12, 2.5],
  [21, 40, 12, 2.4],
  [29, 50, 7, 1.7],
  [65, 57, 11, 2.5],
  [73, 48, 7, 1.5],
  [45, 72, 6, 1.8],
  [87, 13, 17, 3.1],
  [58, 13, 6, 1.6],
  [35, 35, 5, 1.2],
  [66, 35, 6, 1.7],
  [55, 74, 9, 1.75],
  [90, 28, 10, 2.1],
]
// 岛心高度代表苔原表面，玻璃步道掠过岛缘
export const islands = [
  [7, -71, 27, 12.5],
  [-40, -55, 15, 10.5],
  [-22, -83, 39, 9.5],
  [36, -51, 33, 11],
  [57, -30, 18, 9],
  [53, -48, 44, 8.5],
]
export const ringRadius = 79,
  deck = 1.25
const path = (pts: Vector3[], width: number, raised = false, closed = false) => {
  const curve = new CatmullRomCurve3(pts, closed)
  return { points: curve.getSpacedPoints(Math.ceil(curve.getLength() / 2)), width, raised }
}
export const ramp = path(
  [
    V(0, deck, -18),
    V(-6, 2.6, -31),
    V(-30, 7, -36),
    V(-54, 12, -45),
    V(-56, 15, -62),
    V(-38, 18, -72),
    V(-17, 22, -65),
    V(0, 27.8, -57),
    V(19, 31, -58),
    V(32, 34, -62),
    V(48, 35, -56),
  ],
  4.8,
  true,
)
// 终点平台前留一段平坡，保证桥板、站台与行走高度连续
for (const p of ramp.points.slice(-4)) p.y = 35
export const routes = [
  path(
    Array.from({ length: 48 }, (_, i) =>
      V(ringRadius * Math.sin((i * TAU) / 48), deck, ringRadius * Math.cos((i * TAU) / 48)),
    ),
    5.6,
    false,
    true,
  ),
  path([V(0, deck, 11), V(0, deck, 98)], 6.6),
  path([V(-99, deck), V(-12, deck)], 5.2),
  path([V(0, deck, -11), V(0, deck, -18)], 5.2),
  path([V(12, deck), V(30, deck), V(44, deck, 0), V(79, deck, -7)], 4.8),
  path(
    [
      V(0, deck, 66),
      V(-24, deck, 50),
      V(-33, deck, 39),
      V(-37, deck, 25),
      V(-54, deck, 11),
      V(-59, deck),
      V(-48, deck, -28),
      V(-64, deck, -46),
    ],
    4.5,
  ),
  path([V(0, deck, 54), V(18, deck, 56), V(32, deck, 60), V(48, deck, 54), V(53, deck, 42)], 4.4),
  ramp,
]
export const platforms = [V(-35, deck, 34), V(53, deck, 42), ramp.points.at(-1)!]
type Segment = { a: Vector3; b: Vector3; width: number }
const cells = new Map<number, Segment[]>()
function addSegment(a: Vector3, b: Vector3, width: number) {
  const padding = width / 2 + 6
  for (
    let i = Math.floor((Math.min(a.x, b.x) - padding) / 10);
    i <= Math.floor((Math.max(a.x, b.x) + padding) / 10);
    i++
  )
    for (
      let j = Math.floor((Math.min(a.z, b.z) - padding) / 10);
      j <= Math.floor((Math.max(a.z, b.z) + padding) / 10);
      j++
    ) {
      const key = i * 1000 + j
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push({ a, b, width })
    }
}
for (const route of routes)
  route.points.slice(1).forEach((b, i) => addSegment(route.points[i], b, route.width))
for (const p of platforms) addSegment(p, p, 11)
// 网格查询最近桥段，区分同一平面坐标上的地面和高架桥
export function nearest(x: number, z: number, high = false) {
  let gap = Infinity,
    height = deck,
    dx = 0,
    dz = 0
  const nearby = cells.get(Math.floor(x / 10) * 1000 + Math.floor(z / 10)) ?? []
  for (const { a, b, width } of nearby) {
    if (high !== (a.y > deck || b.y > deck)) continue
    const u = b.x - a.x,
      v = b.z - a.z
    const t = clamp(((x - a.x) * u + (z - a.z) * v) / (u * u + v * v || 1), 0, 1)
    const sx = x - a.x - t * u,
      sz = z - a.z - t * v,
      d = Math.hypot(sx, sz)
    if (d - width / 2 < gap) {
      gap = d - width / 2
      height = lerp(a.y, b.y, t)
      dx = sx / (d || 1)
      dz = sz / (d || 1)
    }
  }
  return { gap, height, dx, dz }
}
export function lakeDistance(x: number, z: number) {
  const u = x - pool.x,
    v = z - pool.z
  return (
    Math.hypot(u * 0.936, v * 1.09) +
    1.8 * Math.sin(v * 0.21 + u * 0.14) +
    1.2 * Math.cos(u * 0.35 - v * 0.13) +
    0.54 * Math.cos(0.53 * v + 0.24 * u)
  )
}
export function ground(x: number, z: number) {
  const r = Math.hypot(x, z)
  const h =
    1.7 +
    1.15 * Math.sin(0.14 * x + 0.21 * z) +
    0.74 * Math.sin(0.43 * x - 0.16 * z) +
    0.34 * Math.cos(0.72 * z + x) +
    0.16 * Math.cos(2 * x + z)
  const near = Math.min(nearest(x, z).gap, r - 16, z < -16 && z > -32 ? Math.abs(x) - 6 : 10)
  const bed = -3.1 + 0.66 * Math.sin(x * 0.6 + z * 0.2) + 0.28 * Math.cos(0.7 * z)
  return lerp(
    bed,
    0.62 + Math.max(0.1, h) * smoothstep(near, -0.3, 6),
    smoothstep(lakeDistance(x, z), 26, 34),
  )
}
export function floor(x: number, z: number, previous?: number) {
  const upper = nearest(x, z, true)
  if (upper.gap <= 0 && (previous === undefined || Math.abs(upper.height - previous) < 1.05))
    return upper.height
  const plaza = deck + 0.26 * clamp(Math.floor((17 - Math.hypot(x, z)) / 1.45), 0, 5)
  return Math.max(
    0.22,
    ground(x, z),
    plaza * (1 - smoothstep(Math.min(nearest(x, z).gap, Math.hypot(x, z) - 17), 0, 1.35)),
  )
}
export const hasPier = (p: Vector3, i: number) => i % 7 === 1 && p.y > 2.86 && nearest(p.x, p.z).gap > 1.68
const supports = ramp.points.flatMap((p, i) => (hasPier(p, i) ? [[p.x, p.z, 1.51]] : []))
const obstacles = [
  ...supports,
  [0, 0, 10.7],
  [0, 104, 6],
  [51, 9, 8],
  [61, 8, 6],
  [42, 9, 5],
  ...trunks.map(([x, z, , r]) => [x, z, r * 0.23 + 0.55]),
  ...spires.map(([x, z, , r]) => [x, z, r * 1.38 + 0.58]),
  ...islands.map(([x, z]) => [x, z, 3.9]),
]
export function constrain(pos: Vector3) {
  const prev = pos.y - eyeLevel
  const high = nearest(pos.x, pos.z, true)
  if (prev > deck + 0.9 && Math.abs(high.height - prev) < 1.05 && high.gap > -0.34 && high.gap < 1) {
    pos.x -= (high.gap + 0.34) * high.dx
    pos.z -= (high.gap + 0.34) * high.dz
  }
  for (let step = 0; step < 3; step++) {
    if (prev < 6 && !(high.gap <= 0 && Math.abs(high.height - prev) < 1.05))
      for (const [x, z, r] of obstacles) {
        const dx = pos.x - x,
          dz = pos.z - z,
          d = Math.hypot(dx, dz)
        if (d < r) {
          pos.x = x + (d ? dx / d : 1) * r
          pos.z = z + (d ? dz / d : 0) * r
        }
      }
    const factor = Math.min(1, boundary / Math.hypot(pos.x, pos.z))
    pos.x *= factor
    pos.z *= factor
  }
  pos.y = floor(pos.x, pos.z, prev) + eyeLevel
  return pos
}

export type Agent = { p: Vector3; v: Vector3 }
export const nest = V(-40, 33, 29)
export function flock(agents: Agent[], dt: number, lure?: Vector3) {
  const velocities = agents.map(({ p, v }, i) => {
    const alignment = V(),
      cohesion = V(),
      accel = V()
    let count = 0
    for (const other of agents) {
      const d = p.distanceToSquared(other.p)
      if (d > 225 || other.p === p) continue
      count++
      alignment.add(other.v)
      cohesion.add(other.p)
      if (d < 28) accel.addScaledVector(V().subVectors(p, other.p), 32 / (d + 0.35))
    }
    if (count)
      accel
        .addScaledVector(alignment.divideScalar(count).sub(v), 0.54)
        .addScaledVector(cohesion.divideScalar(count).sub(p), 0.17)
    const offset = p.clone().sub(nest)
    accel.addScaledVector(offset, -0.017 - Math.max(0, offset.length() - 34) * 0.05)
    accel.addScaledVector(V(-offset.z, 7 * Math.sin(i + p.x * 0.18) - offset.y, offset.x), 0.046)
    if (lure) accel.addScaledVector(lure.clone().sub(p), 0.28)
    return v.clone().addScaledVector(accel, dt).clampLength(2.6, 8.4)
  })
  agents.forEach(({ p, v }, i) => {
    v.copy(velocities[i])
    p.addScaledVector(v, dt).sub(nest).clampLength(0, 40).add(nest)
    const r = clamp(Math.hypot(p.x, p.z), 16, 90)
    const k = r / (Math.hypot(p.x, p.z) || 1)
    p.x *= k
    p.z *= k
    p.y = clamp(p.y, 12, Math.min(54, crown * Math.sqrt(1 - (r / radius) ** 2) - 6))
  })
}
// 每组坐标分别指定眼睛位置和注视点
export const views = [
  [V(-22.6, 8.8, 54), V(-48, 15.2, 27)],
  [V(43, 6.5, 57), V(51.5, 7.8, 18)],
  [V(-26, 28, -45), V(9, 24, -67)],
  [V(32, 21, 49), V(0, 35, 0)],
]
export const home = [V(0, 56, 280), V(0, 27, 0)]
export const walks = [
  [V(-24, deck + eyeLevel, 50), V(-36, 10, 33)],
  [V(48, deck + eyeLevel, 54), V(52, 8, 12)],
  [ramp.points[Math.floor(ramp.points.length * 0.58)].clone().add(V(0, eyeLevel, 0)), V(5, 28, -65)],
  [V(0, deck + eyeLevel, 59), V(0, 29, 0)],
]
const tour = [
  home,
  [V(-60, 49, 161), V(-27, 22, 0)],
  [V(-23, 32, 77), V(-52, 19, 32)],
  views[0],
  [V(-10, 6, 32), V(-24, 17, 25)],
  [V(19, 9, 50), V(43, 9, 35)],
  views[1],
  [V(69, 31, 41), V(52, 8, 19)],
  [V(15, 55, -24), V(0, 27, -65)],
  views[2],
  [V(-4, 36, -42), V(38, 24, -53)],
  [V(57, 26, -12), V(0, 36, 0)],
  views[3],
  [V(-13, 24, 71), V(0, 42, 0)],
  [V(-29, 45, 164), V(0, 29, 0)],
]
const tracks = [0, 1].map(
  (i) =>
    new CatmullRomCurve3(
      tour.map((v) => v[i]),
      true,
    ),
)
export const tourSeconds = 90
export function frame(seconds: number) {
  const t = (seconds % tourSeconds) / tourSeconds
  return { eye: tracks[0].getPoint(t), aim: tracks[1].getPoint(t), zone: Math.floor((t * 5 + 0.5) % 5) - 1 }
}
