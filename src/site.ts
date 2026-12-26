import * as T from 'three'
import { V, TAU, ground, radius, crown, smoothstep, deck } from './model'
import {
  Batch,
  color,
  emission,
  glass,
  gold,
  ice,
  metal,
  polar,
  rand,
  range,
  stone,
  surface,
  type Picker,
  boulder,
  erosion,
  instance,
  project,
  moss,
} from './geometry'
import { shieldShader, skyShader, coreShader } from './shaders'
import { maps, weathered } from './materials'

function desertHeight(x: number, z: number) {
  const r = Math.hypot(x, z)
  const dune =
    2.4 * Math.sin(x * 0.061 + 0.049 * z) +
    1.3 * Math.sin(0.118 * z + 0.028 * x) +
    0.5 * Math.sin(0.22 * x - 0.19 * z)
  const cliffs = erosion(x * 0.012, 2.2, z * 0.012) + 0.3 * erosion(x * 0.031, 1, z * 0.031)
  const peaks = Math.max(0, cliffs + 0.36) * (0.36 + 0.64 * smoothstep(r, 250, 740))
  const h =
    peaks * 86 + Math.abs(erosion(x * 0.012, 1, z * 0.012)) * 17 + 3 * erosion(x * 0.042, 0, z * 0.042)
  const clearing = z > 0 ? 1 - 0.83 * smoothstep(z, 155, 310) * (1 - smoothstep(Math.abs(x), 75, 224)) : 1
  return (
    -6.8 +
    smoothstep(r, 116, 174) * dune +
    clearing * smoothstep(r, 226, 437) * (h + 1.6 * Math.sin(h * 0.34))
  )
}
export function landscape(scene: T.Scene) {
  const sky = new T.Mesh(new T.SphereGeometry(1900, 48, 32), skyShader())
  sky.renderOrder = -10
  scene.add(sky)
  const geo = new Batch()
  const sand = weathered(
    new T.MeshStandardMaterial({
      ...maps('sand'),
      vertexColors: true,
      roughness: 1,
      normalScale: new T.Vector2(0.38, 0.38),
    }),
  )
  for (const outer of [false, true]) {
    const desert = surface(584, outer ? 137 : 63, (a, t) => {
      t = outer ? 0.36 + 0.64 * t : 0.36 * t
      const p = polar(104 + 980 * t ** 1.66, 0, -a)
      p.y = desertHeight(p.x, p.z)
      return p
    })
    geo.add(
      project(desert, outer ? 28 : 12),
      (i) => {
        const { position: p } = desert.attributes,
          h = p.getY(i),
          r = Math.hypot(p.getX(i), p.getZ(i))
        return color(0xcc7059)
          .lerp(color(0x783549), smoothstep(r, 170, 444))
          .multiplyScalar(0.87 + 0.045 * Math.sin(h * 0.42) + 0.08 * Math.cos(h * 0.18))
      },
      outer ? stone : sand,
    )
  }
  // 侧壁上的台阶和层理沿等高线展开
  for (let j = 0; j < 39; j++) {
    const a = j * 2.4,
      r = range(310, 810),
      p = polar(r, 0, a)
    const w = range(41, 120),
      h = (range(49, 116) * r) / 720
    if (p.z > 225 && Math.abs(p.x) < 192) continue
    const mesa = surface(
      64,
      37,
      (u, t) => {
        const f = erosion(Math.sin(u) * 2 + j, t * 4, Math.cos(u) * 2)
        const width = (1 - 0.53 * t - 0.46 * t ** 12 + 0.09 * f + 0.025 * Math.sin(t * 38)) * w
        return polar(width, h * (t + 0.059 * f) - 12, u).add(p)
      },
      false,
    )
    geo.add(
      project(mesa, 29, true),
      (i) => color(0xad5550, 0.75 + 0.17 * Math.sin(mesa.attributes.position.getY(i) * 0.82)),
      stone,
    )
  }
  const land = surface(384, 158, (a, t) => {
    const p = polar(106 * t, 0, -a)
    p.y = ground(p.x, p.z)
    return p
  })
  geo.add(
    project(land, 6),
    (i) => {
      const h = land.attributes.position.getY(i)
      return color(0x153e55)
        .lerp(color(0x359e77), smoothstep(h, -0.75, 3.4))
        .multiplyScalar(0.84 + 0.16 * Math.sin(h * 5.3))
    },
    moss,
  )
  geo.build(scene)
  for (let k = 0; k < 3; k++) {
    const m = stone.clone()
    m.vertexColors = false
    instance(scene, boulder(12, k), m, 355, (obj) => {
      const a = rand() * TAU,
        r = range(119, 222),
        s = range(0.16, 4.87) * (r < 148 ? 0.48 : 1)
      obj.position.copy(polar(r, 0, a))
      obj.position.y = desertHeight(obj.position.x, obj.position.z) - s * 0.21
      obj.rotation.set(0.24, a, 0.36)
      obj.scale.set(s * 1.2, s * range(0.36, 0.87), s * range(0.58, 1.42))
      return color(0x914d4c, range(0.46, 1.33))
    })
  }
  return sky
}
const steel = 0x648397,
  dark = 0x223550,
  trim = 0xb7d2de
// 旋成剖面把承重台阶、内收腰线和斜边连成同一块表皮
export function casting(b: Batch, y: number, r: number, h: number, tint: number, mat: T.Material = metal) {
  const profile = [
    [0.86, -0.5],
    [0.96, -0.5],
    [1, -0.35],
    [1, 0.16],
    [0.985, 0.24],
    [0.985, 0.37],
    [0.949, 0.5],
    [r > 100 ? 0.894 : 0, 0.5],
  ]
  b.add(
    surface(128, profile.length - 1, (a, t, i, j) => polar(profile[j][0] * r, y + h * profile[j][1], a)),
    (i) => color(tint, [0.55, 0.85, 0.86, 1, 0.48, 0.58, 1.2, 1][Math.floor(i / 129)]),
    mat,
  )
}
export function structure(scene: T.Scene, pick: Picker) {
  const hull = new Batch()
  const dome = new T.SphereGeometry(radius, 176, 88, 0, TAU, 0, TAU / 4).scale(1, crown / radius, 1)
  const shield = new T.Mesh(dome, shieldShader())
  shield.renderOrder = 4
  scene.add(shield)
  pick(shield, 7)
  const glazing = new T.Mesh(
    dome,
    new T.MeshPhysicalMaterial({
      color: 0x5bc7eb,
      roughness: 0.14,
      ior: 1.48,
      clearcoat: 0.88,
      transparent: true,
      opacity: 0.046,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  glazing.material.forceSinglePass = true
  scene.add(glazing)
  for (const [y, r, h] of [
    [-6, 114, 4],
    [-3.4, 112.4, 2.7],
    [-0.75, 110.8, 2.7],
    [1.05, 108.5, 1.2],
  ]) {
    casting(hull, y, r, h, y === -3.4 ? dark : steel)
    hull.ring(V(0, y + 0.19 * h), r, 0.103, y < -4 ? gold : ice, emission, 0, 256)
  }
  const domePoint = (a: number, t: number, d = 0) =>
    polar((radius + d) * Math.cos(t), (crown + d) * Math.sin(t), a)
  for (let i = 0; i < 144; i++) {
    const a = (i * TAU) / 144
    hull.box(polar(109, 0.68, a), 4.55, 1.95, 2.9, steel, a)
    hull.box(polar(110.41, 0.83, a), 4.32, 0.81, 0.22, dark, a)
    for (let k = -1; k <= 1; k++)
      hull.box(polar(110.61, 0.83, a + k * 0.012), 1.06, 0.32, 0.18, (i + k) % 5 ? ice : gold, a, emission)
    hull.box(polar(111.8, -3, a), 4.66, 2.03, 1.34, i % 3 ? steel : dark, a)
    hull.box(polar(112.51, -2.65, a), 4.15, 0.21, 0.23, i % 4 ? trim : gold, a, i % 4 ? metal : emission)
    if (i % 9 !== 4) continue
    for (const [r, y, w, h, d, c] of [
      [107, 1, 8, 12, 6, dark],
      [110, -0.8, 6.7, 12.7, 7, steel],
      [114, -1, 4.2, 10.4, 2, dark],
      [114.5, -0.3, 3.4, 8.6, 1.3, steel],
      [108, 7, 6.9, 1.5, 5, trim],
    ]) {
      hull.box(polar(r, y, a), w, h, d, c, a)
    }
    for (let k = -1; k <= 1; k++) {
      hull.box(polar(115.28, -0.45, a + k * 0.007), 0.26, 6.56, 0.2, ice, a, emission)
      hull.box(polar(107.5, 8, a + k * 0.016), 1.37, 0.43, 4.3, gold, a, emission)
    }
    const arc = Array.from({ length: 20 }, (_, j) => domePoint(a, j * 0.079))
    hull.pipe(arc, 0.414, steel, metal, 72, 10)
    hull.pipe(
      arc.map((p) => p.clone().multiplyScalar(1.004)),
      0.071,
      color(0x4fbbdf, 1.3),
      emission,
      64,
    )
    hull.pipe(
      arc.map((p) => p.clone().multiplyScalar(0.984)),
      0.146,
      dark,
      metal,
      64,
    )
    hull.pipe(
      Array.from({ length: 43 }, (_, j) => domePoint(a, j * 0.0357, j % 2 ? -0.2 : -1.52)),
      0.075,
      trim,
      metal,
      42,
      5,
    )
    for (let k = 1; k < 6; k++) {
      const t = k * 0.247,
        dir = k % 2 ? 1 : -1
      hull.pipe(
        Array.from({ length: 12 }, (_, j) => domePoint(a + (dir * j * TAU) / 176, t - (0.247 * j) / 11)),
        0.098,
        steel,
        metal,
        14,
      )
      hull.ball(domePoint(a, t, 0.34), 0.36, ice)
    }
  }
  for (let j = 1; j <= 5; j++) {
    const t = j * 0.247
    hull.ring(V(0, crown * Math.sin(t)), radius * Math.cos(t), 0.092, steel, metal, 0, 208)
  }
  casting(hull, 93.8, 10.3, 2.9, steel)
  casting(hull, 95.6, 6.3, 1.7, dark)
  hull.ring(V(0, 95), 10, 0.36, ice)
  hull.ball(V(0, 96.7), 0.86, gold)
  // 基座外沿布置检修舱盖、散热鳍片与成组的能源单元
  for (let j = 0; j < 48; j++) {
    const a = (j * TAU) / 48
    hull.box(polar(112.72, -3.39, a), 4.05, 2.61, 0.52, dark, a)
    hull.box(polar(113.02, -3.46, a), 3.56, 2.15, 0.34, steel, a)
    for (let k = -2; k <= 2; k++)
      hull.box(
        polar(113.24, -3.4 + 0.35 * k, a),
        2.67,
        0.145,
        0.16,
        k === 2 ? gold : dark,
        a,
        k === 2 ? emission : metal,
      )
    for (let k = 0; k < 4; k++) {
      const u = a + 0.033 + k * 0.018
      hull.box(polar(109, 2, u), 1.57, 0.41, 3.72, dark, u)
      for (let m = -1; m <= 1; m++)
        hull.box(
          polar(109 + m * 0.93, 2.25, u),
          1.25,
          0.12,
          0.75,
          m === 0 ? 0x31798f : 0x3e9eb7,
          u,
          m === 0 ? emission : metal,
        )
    }
  }
  hull.build(scene, 7, pick)
  const gate = new Batch()
  for (let j = 0; j < 5; j++) {
    const z = 103 + j * 3.4
    gate.pipe(
      [V(-10, -5, z), V(-10, 5, z), V(-7, 11, z), V(0, 12, z), V(7, 11, z), V(10, 5, z), V(10, -5, z)],
      1.45,
      j % 2 ? dark : steel,
      metal,
      44,
      12,
    )
    gate.box(V(0, 12.6, z), 13, 1.5, 2.54, trim)
    for (const s of [-1, 1])
      gate.box(V(s * 9, 3.3, z + 0.92), 0.49, 7, 1.2, j === 4 ? gold : ice, 0, emission)
  }
  gate.box(V(0, 4, 109), 17.5, 13, 14.7, dark)
  for (const s of [-1, 1]) {
    gate.box(V(s * 3.8, 4.8, 116.7), 7.25, 10.4, 0.6, steel)
    gate.box(V(s * 3.8, 4.7, 117.1), 6.5, 9, 0.42, dark)
    for (let j = 0; j < 5; j++) gate.box(V(s * 3.8, 1.2 + j * 1.7, 117.4), 5.7, 1.45, 0.32, 0x426079)
    gate.box(V(s * 3.8, 7.4, 117.65), 4.75, 0.64, 0.31, ice, 0, emission)
    for (let k = 0; k < 7; k++) {
      gate.box(
        V(s * 6.44, 1.55 + 1.06 * k, 117.64),
        0.46,
        0.12,
        0.21,
        k === 4 ? gold : trim,
        0,
        k === 4 ? emission : metal,
      )
      gate.box(
        V(s * (1.44 + 0.74 * k), 10.34, 117.1),
        0.56,
        0.32,
        0.43,
        k % 2 ? dark : gold,
        0,
        k % 2 ? metal : emission,
      )
    }
    gate.box(V(s * 0.36, 4.5, 117.4), 0.17, 9.6, 0.28, gold, 0, emission)
    const beacon = new T.Group()
    beacon.position.set(s * 17, 0, 115)
    const mast = new Batch()
    casting(mast, -2, 3, 10, steel)
    mast.pipe([V(0, 0), V(0, 14)], 0.54, trim)
    casting(mast, 13, 1.74, 2, steel)
    mast.ball(V(0, 14.5), 0.68, gold, emission, 1.48)
    mast.ring(V(0, 14), 1.4, 0.24, ice)
    mast.build(beacon)
    scene.add(beacon)
  }
  for (let j = 0; j < 25; j++) {
    gate.box(V(0, -0.38 - 0.268 * j, 118.5 + j * 1.04), 17 + j * 0.34, 0.61, 1.28, steel)
    for (const s of [-1, 1])
      gate.box(
        V(s * (7.7 + j * 0.16), -0.038 - 0.268 * j, 118.5 + j * 1.04),
        0.7,
        0.09,
        0.84,
        j % 3 ? ice : gold,
        0,
        emission,
      )
  }
  gate.build(scene)
}

export function reactor(scene: T.Scene, pick: Picker) {
  const b = new Batch()
  for (let j = 0; j < 6; j++) {
    const r = 17 - 1.45 * j,
      y = deck + j * 0.26
    casting(b, y - 0.48, r, 0.96, j % 2 ? steel : dark)
    b.ring(V(0, y - 0.18), r * 0.99, 0.078, j % 2 ? gold : ice, emission, 0, 144)
  }
  for (const [y, r, h] of [
    [3, 10, 1.8],
    [5, 9.1, 2.3],
    [8, 8, 3.7],
    [10.5, 7, 1.8],
    [63, 7, 2],
    [66, 8.8, 4],
    [70, 7, 3],
    [80, 4, 3],
    [87, 6.1, 2],
  ]) {
    casting(b, y, r, h, steel)
    b.ring(V(0, y + 0.26 * h), r, 0.19, y % 2 ? gold : ice)
  }
  const core = new T.Mesh(
    surface(80, 78, (a, t) =>
      polar((3.5 + 0.44 * Math.sin(t * 19 + a * 3)) * (1 - 0.81 * smoothstep(t, 0.69, 1)), 6 + t * 87, a),
    ),
    coreShader(),
  )
  scene.add(core)
  pick(core, 6)
  b.add(
    surface(112, 36, (a, t) => polar(5.22 - 0.8 * Math.sin(t * Math.PI), 10 + 54 * t, a)),
    0x36c9f4,
    glass,
  )
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12
    const ribs = [
      polar(9.7, 3, a),
      polar(8.2, 9, a),
      polar(5.6, 19, a + 0.08),
      polar(5.5, 52, a + 0.16),
      polar(8, 65, a),
      polar(3.6, 80, a),
      polar(6.6, 93.7, a),
    ]
    b.pipe(ribs, 0.42, trim, metal, 54, 10)
    b.pipe(
      ribs.map((p) => p.clone().add(polar(0.41, 0, a))),
      0.076,
      gold,
      emission,
      54,
    )
    for (let k = 0; k < 8; k++) b.box(polar(8.1, 6.48 + k * 0.39, a), 2.5, 0.17, 0.49, dark, a)
    for (let k = 0; k < 9; k++) {
      const h = 14 + k * 5.53,
        u = a + 0.08 + (0.08 * k) / 9
      b.box(polar(5.12, h, u), 1.47, 0.39, 1.18, dark, u)
      b.box(polar(5.76, h, u), 0.63, 0.18, 0.12, k % 2 ? gold : ice, u, emission)
    }
    const duct = [polar(6.3, 70, a), polar(12, 78, a), polar(23, 87, a), polar(35, 88.6, a)]
    b.pipe(duct, 0.39, steel, metal, 36, 10)
    b.pipe(
      duct.map((p) => p.add(V(0, -0.38))),
      0.21,
      ice,
      emission,
      36,
    )
  }
  for (let j = 0; j < 2; j++) {
    const spiral = Array.from({ length: 129 }, (_, k) =>
      polar(3.82, 8 + k * 0.439, k * 0.148 + j * Math.PI),
    )
    b.pipe(spiral, 0.22, j ? gold : ice, emission, 190)
  }
  // 螺旋平台内外同时设置护栏
  for (let i = 0; i < 212; i++) {
    const a = i * 0.059,
      y = 9 + i * 0.218
    b.box(polar(9, y, a), 0.64, 0.29, 3.2, steel, a)
    if (i % 4 === 0) b.box(polar(10.48, y + 0.54, a), 0.097, 1.21, 0.13, trim, a)
  }
  for (const r of [7.48, 10.54])
    for (const dy of [0, 1.12]) {
      b.pipe(
        Array.from({ length: 109 }, (_, k) => polar(r, 9 + dy + k * 0.428, k * 0.116)),
        dy ? 0.073 : 0.15,
        dy ? ice : dark,
        dy ? emission : metal,
        224,
      )
    }
  b.build(scene, 6, pick)
  return [22, 40, 59].map((y, i) => {
    const group = new T.Group()
    group.position.y = y
    scene.add(group)
    const r = 15 - i * 1.68
    for (const d of [0, 2]) {
      b.ring(V(), r - d, 0.47, steel, metal, 0, 152)
      b.ring(V(0, 0.12), r - d + 0.46, 0.133, d ? gold : ice, emission, 0, 152)
    }
    for (let j = 0; j < 72; j++) {
      const a = (j * TAU) / 72
      b.box(polar(r - 1, 0, a), 0.48, 0.49, 2.33, j % 6 ? trim : dark, a + 0.35)
      if (j % 3 === 0)
        b.box(polar(r - 1, 0.36, a), 0.24, 0.19, 1.53, j % 2 ? gold : ice, a + 0.35, emission)
    }
    group.rotation.z = i % 2 ? 0.087 : -0.061
    b.build(group, 6, pick)
    return group
  })
}
