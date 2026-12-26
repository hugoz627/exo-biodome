import * as T from 'three'
import { TAU, V, ground, islands, pool, spires, trunks, nest, flock } from './model'
import {
  Batch,
  color,
  emission,
  glass,
  gold,
  ice,
  pink,
  polar,
  rand,
  range,
  stone,
  surface,
  type Picker,
} from './geometry'
import { mineralShader, waterShader } from './shaders'

function leaf(batch: Batch, p: T.Vector3, a: number, h: number, w: number, tint: T.Color) {
  // 折脊叶片在风口向外卷曲
  const g = surface(4, 7, (u, t) => {
    const v = polar(
      h * Math.pow(t, 1.75) * 0.66 + w * 0.31 * Math.sin(u) * Math.sin(t * Math.PI),
      h * (t - 0.31 * t ** 4),
      a,
    )
    return v.add(polar(w * Math.cos(u) * Math.sin(t * Math.PI) ** 0.69, 0, a + TAU / 4)).add(p)
  })
  batch.add(
    g,
    (i) => tint.clone().multiplyScalar(0.034 + 0.74 * (i / 32) ** 2 + (i % 4 === 1 ? 0.13 : 0)),
    emission,
  )
}

export function meadow(scene: T.Scene) {
  const b = new Batch()
  const verts: number[] = [],
    colors: number[] = []
  for (let i = 0; i < 3700; i++) {
    const p = polar(Math.sqrt(range(4, 299)), 0, rand() * TAU)
    if (
      Math.min(Math.abs(p.x), Math.abs(p.z), Math.abs(p.length() - 12)) < 1.05 ||
      p.distanceTo(pool) < 3.6
    )
      continue
    p.y = ground(p.x, p.z) - 0.058
    const tint = rand() > 0.76 ? color(0x87ffbe) : color(0x1bebdd)
    const length = range(0.19, 0.72)
    if (i % 13 === 0) for (let j = 0; j < 7; j++) leaf(b, p, rand() * TAU, range(0.36, 1.54), 0.14, tint)
    for (let j = 0; j < 7; j++) {
      const a = rand() * TAU
      const o = p.clone().add(polar(rand() * 0.31, 0, a))
      const end = o.clone().add(polar(0.26, length * range(0.69, 1.36), a))
      verts.push(...o.toArray(), ...o.add(polar(0.093, 0, a + 1.57)).toArray(), ...end.toArray())
      colors.push(
        0.002,
        0.026,
        0.042,
        0.007,
        0.063,
        0.041,
        ...tint
          .clone()
          .multiplyScalar(rand() ** 4 + 0.052)
          .toArray(),
      )
      if (j === 0 && i % 3 === 0) b.ball(end, 0.028, rand() < 0.5 ? gold : ice, emission, 1.56)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  scene.add(new T.Mesh(g, emission))
  b.build(scene)
}

export function grove(scene: T.Scene, pick: Picker) {
  const mark = V()
  const b = new Batch()
  function mushroom(x: number, z: number, h: number, r: number, index: number, large: boolean) {
    const p = V(x, ground(x, z) - 0.11, z)
    const phase = range(0, TAU)
    const shift = (t: number) => p.clone().add(polar(0.14 * r * Math.sin(t * 5 + phase), t * h, phase))
    const tint = index % 3 === 1 ? color(0xff41e9, 1.71) : color(0x19eaff, 1.76)
    const inner = index % 3 === 1 ? color(0x8d36ca) : color(0x2552ba)
    const stem = surface(large ? 14 : 6, large ? 16 : 4, (a, t) =>
      shift(t).add(polar(r * (0.089 + 0.135 * (2 * t - 1) ** 4 + 0.016 * Math.sin(7 * a)), 0, a)),
    )
    b.add(
      stem,
      (i) => color(0x453460).lerp(tint, (i / stem.attributes.position.count) ** 3 * 0.68),
      stone,
    )
    const center = shift(1)
    if (large && index === 1) mark.copy(center)
    const brim = (a: number, t: number) =>
      center
        .clone()
        .add(
          polar(
            r * t * (1 + 0.034 * Math.sin(a * 5 + phase) + 0.024 * Math.sin(a * 3)),
            r *
              (0.35 -
                0.5 * t * t -
                0.09 * t ** 10 +
                0.069 * Math.cos(a * 4) * t +
                0.036 * Math.sin(32 * a) * t ** 4),
            a,
          ),
        )
    const n = large ? 96 : 16
    const rows = large ? 10 : 4
    const cap = surface(n, rows, (a, t) => brim(a, 1 - t))
    b.add(
      cap,
      (i) => {
        const t = 1 - Math.floor(i / n) / rows
        const vein = 0.19 * (1 + Math.cos((((i % n) * TAU) / n) * 32)) * t
        return inner
          .clone()
          .multiplyScalar(0.59)
          .lerp(tint, Math.max(0, 0.41 - t * 0.53) + vein + 0.58 * t ** 12)
      },
      glass,
    )
    if (!large) return
    for (let j = 0; j < 32; j++) {
      const a = (TAU * j) / 32
      b.pipe(
        [center.clone().add(V(0, -r * 0.19)), brim(a, 0.49).add(V(0, -r * 0.25)), brim(a, 1)],
        r * 0.0074,
        tint,
        emission,
        7,
        4,
      )
      const edge = brim(a, 1)
      if (j % 3 === 0) {
        const len = r * range(0.47, 1.28)
        const vines = Array.from({ length: 8 }, (_, k) =>
          edge.clone().add(V(0.094 * Math.sin(k * 0.86), (-len * k) / 7, 0.067 * Math.sin(k))),
        )
        b.pipe(vines, 0.013, tint, emission, 10, 4)
        for (let k = 3; k <= 7; k += 2)
          b.ball(vines[k], k === 7 ? 0.066 : 0.035, k === 7 ? gold : tint, emission, 1.69)
      }
    }
    b.pipe(
      Array.from({ length: 97 }, (_, j) => brim((TAU * j) / 96, 1)),
      0.024,
      tint,
      emission,
      128,
      5,
    )
    for (let j = 0; j < 94; j++) {
      const a = rand() * TAU,
        t = Math.sqrt(rand()) * 0.97
      b.ball(brim(a, t), r * range(0.005, 0.031), j % 4 ? tint : color(0xffdbff, 1.4), emission, 0.69)
    }
    for (let j = 0; j < 7; j++) {
      const a = (j * TAU) / 7
      b.pipe(
        Array.from({ length: 12 }, (_, k) => {
          const t = k / 12
          return shift(t).add(polar(r * (0.091 + 0.146 * (2 * t - 1) ** 4), 0, a + t))
        }),
        0.017,
        tint,
        emission,
        12,
        4,
      )
    }
  }
  trunks.forEach(([x, z, h, r], i) => {
    mushroom(x, z, h, r, i, true)
    for (let j = 0; j < 20; j++) {
      const p = polar(range(0.34, 1.79), 0, rand() * TAU).add(V(x, 0, z))
      if (Math.abs(p.z) < 1.16 || Math.abs(p.length() - 12) < 1) continue
      const height = range(0.33, 1.28)
      mushroom(p.x, p.z, height, height * 0.42, j, false)
    }
  })
  b.build(scene, 0, pick)
  return mark
}

export function spring(scene: T.Scene, pick: Picker) {
  const b = new Batch()
  const mineral = mineralShader()
  for (const [x, z, h, r] of spires) {
    for (let j = 0; j < 9; j++) {
      const a = (TAU * j) / 8
      const size = j ? range(0.23, 0.72) : 1
      const base = V(x, ground(x, z) - 0.22, z).add(polar(j ? 0.82 * r : 0, 0, a))
      const length = h * size
      const radius = r * size
      const edge = (u: number, t: number) =>
        base
          .clone()
          .add(polar(radius * (t === 1 ? 0.012 : t === 0 ? 0.73 : 1), length * t, u))
          .add(polar((j ? 0.46 : 0.115) * length * t, 0, a))
      const heights = [0, 0.72, 1]
      const g = surface(6, 2, (u, _t, _i, k) => edge(u, heights[k])).toNonIndexed()
      const tint = color(j % 3 ? 0x8135ff : 0xde68ff)
      const facet = [0.25, 0.52, 0.33, 0.6, 0.36, 0.23]
      b.add(
        g,
        (i) =>
          tint
            .clone()
            .lerp(ice, i >= 36 ? 0.33 : 0)
            .multiplyScalar(facet[Math.floor(i / 6) % 6]),
        glass,
      )
      const core = surface(6, 2, (u, _t, _i, k) =>
        base
          .clone()
          .lerp(edge(u, heights[k]), 0.83)
          .lerp(edge(u + Math.PI, heights[k]), 0.16),
      )
      b.add(core, 0xffffff, mineral)
      for (let k = 0; k < 6; k++) {
        const u = (TAU * k) / 6
        b.pipe([edge(u, 0), edge(u, 0.72)], 0.014, j ? color(0x6150fa) : color(0xff57ee), emission, 1, 4)
        b.pipe([edge(u, 0.72), edge(u, 1)], 0.013, color(0x49c9fe, 1.48), emission, 1, 4)
      }
      b.ball(edge(0, 1), 0.044, ice)
    }
  }
  b.build(scene, 2, pick)
  const water = new T.Mesh(new T.CircleGeometry(3.72, 112).rotateX(-Math.PI / 2), waterShader())
  water.position.copy(pool).y = 0.18
  scene.add(water)
  pick(water, 3)
  const rings = Array.from({ length: 3 }, () => {
    const ring = new T.Mesh(
      new T.TorusGeometry(1, 0.011, 4, 64).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: ice, transparent: true, depthWrite: false }),
    )
    ring.position.copy(pool).y = 0.2
    scene.add(ring)
    return ring
  })
  return rings
}

export function terraces(scene: T.Scene, pick: Picker) {
  const b = new Batch()
  return islands.map(([x, z, y, r], index) => {
    const group = new T.Group()
    group.position.set(x, y, z)
    scene.add(group)
    const radii = [0.086, 0.31, 0.67, 0.96, 1, 0.84]
    const shape = surface(18, 5, (a, t, i, j) =>
      polar(r * (radii[j] + range(-0.073, 0.073)), r * ((t - 1) * 1.36 + range(-0.09, 0.044)), a),
    )
    b.add(shape.toNonIndexed(), (i) => color(i > 430 ? 0x24956e : 0x664375, range(0.5, 1.1)), stone)
    b.drum(V(0, -r * 0.093), r * 0.85, 0.35, 0x178364, stone, r * 0.84, 18)
    for (let j = 0; j < 24; j++) {
      const a = rand() * TAU
      const p = polar(rand() * r * 0.87, -0.12, a)
      b.ball(p, range(0.18, 0.56), color(0x4bfbb2, range(0.51, 1.3)), stone, 0.56)
      for (let k = 0; k < 4; k++) leaf(b, p, a + 1.55 * k, range(0.4, 1.65), 0.144, k === 1 ? gold : ice)
    }
    for (let j = 0; j < 13; j++) {
      const p = polar(range(0.36, 0.94) * r, -0.34 * r, (TAU * j) / 13)
      b.ball(p, 0.2, 0x493759, stone, range(1, 3))
      b.ball(p.clone().add(V(0, -0.49)), 0.035, ice, emission, 2)
    }
    for (let j = 0; j < 3; j++)
      b.ring(
        V(0, -(0.74 + j * 0.33) * r),
        r * (0.94 - j * 0.23),
        0.026,
        j === 1 ? ice : gold,
        emission,
        0.14,
      )
    b.build(group, 4, pick)
    const flowers = new T.Group()
    const puffs: T.Vector3[] = []
    group.add(flowers)
    for (let j = 0; j < 5; j++) {
      const root = polar(r * 0.61, 0.0, (j * TAU) / 5)
      const end = root.clone().add(polar(0.46, range(1.22, 2.35), j))
      puffs.push(end)
      b.pipe([root, root.clone().lerp(end, 0.6).add(V(0.17, 0)), end], 0.014, gold, emission, 7, 4)
      b.ball(end, 0.109, gold)
      for (let k = 0; k < 32; k++) {
        const v = polar(0.27, 0, k * 2.4)
        v.y = 0.5 - k / 32
        const hair = v.normalize().multiplyScalar(range(0.23, 0.4)).add(end)
        b.pipe([end, hair], 0.006, ice, emission, 1, 3)
        b.ball(hair, 0.029, color(0xffd899, 2))
      }
    }
    b.build(flowers, 5, pick)
    return { group, flowers, puffs, y, index }
  })
}

export function plankton(scene: T.Scene, pick: Picker) {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const p = nest.clone().add(polar(range(0.72, 4.7), range(-2, 2.61), rand() * TAU))
    const body = new T.Group()
    const b = new Batch()
    const tint = i % 3 ? ice : pink
    b.ball(V(), 0.091, tint, emission, 1.21)
    b.pipe([V(), V(0, -0.06, -0.23), V(0.064, -0.11, -0.64)], 0.014, tint, emission, 8, 4)
    b.build(body, 1, pick)
    const wings = [-1, 1].map((s) => {
      const wing = new T.Group()
      const g = surface(4, 7, (a, t) =>
        V(
          s * 0.47 * t,
          0.082 * Math.sin(t * TAU) + 0.027 * Math.sin(a),
          0.19 * Math.cos(a) * (1 - t * t) - 0.21 * t * t,
        ),
      )
      b.add(g, (j) => tint.clone().multiplyScalar(0.3 + (0.6 * j) / 32), glass)
      b.pipe(
        Array.from({ length: 8 }, (_, k) => {
          const t = k / 7
          return V(s * 0.47 * t, 0.082 * Math.sin(t * TAU), 0.19 * (1 - t * t) - 0.21 * t * t)
        }),
        0.013,
        tint,
        emission,
        8,
        4,
      )
      b.build(wing, 1, pick)
      body.add(wing)
      return wing
    })
    scene.add(body)
    return { p, v: polar(1, range(-0.32, 0.32), rand() * TAU), body, wings }
  })
  const move = (dt: number, t: number, lure?: T.Vector3) => {
    flock(rays, dt, lure)
    rays.forEach(({ body, wings, p, v }, i) => {
      body.position.copy(p)
      body.lookAt(p.clone().add(v))
      wings[0].rotation.z = 0.57 * Math.sin(4 * t + i)
      wings[1].rotation.z = -wings[0].rotation.z
    })
  }
  return { move, rays }
}
