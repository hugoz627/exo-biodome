import * as T from 'three'
import { V, TAU, ground, pool } from './model'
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
} from './geometry'
import { shieldShader, skyShader } from './shaders'

export function landscape(scene: T.Scene) {
  const sky = new T.Mesh(new T.SphereGeometry(360, 48, 32), skyShader())
  sky.renderOrder = -10
  scene.add(sky)
  const geo = new Batch()
  const count = 320
  for (let layer = 0; layer < 4; layer++) {
    const radius = [136, 95, 63, 37][layer]
    const heights = Array.from({ length: count }, (_, i) => {
      const a = (i * TAU) / count
      return (
        (Math.abs(Math.sin(a * 6.5 + layer * 7.6)) * 0.52 +
          0.19 * Math.cos(a * 19 + layer * 2) +
          0.13 * Math.sin(a * 34) +
          0.07 * Math.sin(a * 82) +
          rand() * 0.1 +
          0.28) *
        [22, 12, 7, 4.9][layer]
      )
    })
    const g = surface(count, 12, (a, t, i) =>
      polar(
        radius * (0.68 + 0.39 * t + rand() * 0.037),
        -3 + t * heights[i] + range(-1, 1) * (1 - t) * 2.3,
        a,
      ),
    )
    const tone = color([0x6b365e, 0x70385d, 0x94464d, 0x8c4144][layer])
    geo.add(
      g.toNonIndexed(),
      (i) => tone.clone().multiplyScalar(0.68 + Math.sin(i * 0.3) * 0.06 + 0.31 * rand()),
      stone,
    )
  }
  const desert = surface(208, 86, (a, t) => {
    const r = 17.7 + 61 * t
    const p = polar(r, 0, a)
    p.y =
      -1.65 +
      Math.sin(r * 0.77 + 0.23 * p.x) * 0.54 +
      Math.sin(p.z * 0.45 + a) * 0.6 +
      0.25 * Math.sin(a * 31 + r) +
      rand() * 0.29
    return p
  })
  geo.add(
    desert.toNonIndexed(),
    (i) => color(0xab5146, 0.66 + 0.23 * rand() + 0.14 * Math.sin(i * 0.31)),
    stone,
  )
  for (let i = 0; i < 1050; i++) {
    const r = range(18.7, 45),
      a = rand() * TAU
    const s = range(0.14, 1.67) * (r < 24 ? 0.61 : 1)
    const p = polar(r, -1.21 + rand() * 0.44, a)
    const rocks = new T.DodecahedronGeometry(s)
      .scale(1, range(0.4, 1.4), 0.72)
      .rotateY(a)
      .rotateZ(range(-0.6, 0.6))
    geo.add(
      rocks.translate(...p.toArray()),
      color(rand() < 0.3 ? 0x984148 : 0x542940, range(0.5, 1.2)),
      stone,
    )
  }
  const land = surface(192, 98, (a, t) => {
    const p = polar(17.85 * t, 0, -a)
    p.y = ground(p.x, p.z)
    return p
  })
  geo.add(
    land,
    (i) => {
      const h = land.attributes.position.getY(i)
      return color(0x153342)
        .lerp(color(0x108276), Math.max(0, h + 0.18) * 0.72)
        .multiplyScalar(range(0.76, 1.08))
    },
    stone,
  )
  for (let i = 0; i < 560; i++) {
    const p = polar(range(3, 17.5), 0, rand() * TAU)
    if (
      Math.min(Math.abs(p.x), Math.abs(p.z), Math.abs(Math.hypot(p.x, p.z) - 12)) < 1.18 ||
      p.distanceTo(pool) < 3.35
    )
      continue
    p.y = ground(p.x, p.z)
    geo.ball(p, range(0.12, 0.58), color(0x286069, range(0.26, 0.96)), stone, range(0.45, 0.84))
  }
  geo.build(scene)
  return sky
}

export function structure(scene: T.Scene, pick: Picker) {
  const hull = new Batch()
  const shield = new T.Mesh(
    new T.SphereGeometry(18, 128, 64, 0, TAU, 0, TAU / 4).scale(1, 13.8 / 18, 1),
    shieldShader(),
  )
  shield.renderOrder = 4
  scene.add(shield)
  pick(shield, 7)
  const steel = 0x456277,
    dark = 0x192c42,
    trim = 0x93abba
  hull.drum(V(0, -1.61), 18.55, 2.8, dark, metal, 19.1, 128)
  hull.drum(V(0, -0.12), 18.32, 0.32, steel, metal, 18.65, 128)
  for (const [y, w, c] of [
    [-0.01, 0.082, 0x76edff],
    [-0.32, 0.068, 0x2a98cc],
    [-1, 0.038, 0xff7115],
    [0.58, 0.042, 0x63fcff],
  ]) {
    hull.ring(V(0, y), y > 0 ? 18.03 : 18.62, w, color(c, 2), emission, 0, 160)
  }
  for (let i = 0; i < 96; i++) {
    const a = (i * TAU) / 96
    hull.box(polar(18, 0.28, a), 1.14, 0.46, 0.65, steel, a)
    hull.box(polar(18, 0.55, a), 1.11, 0.1, 0.69, trim, a)
    hull.box(polar(18.65, -0.55, a), 1.13, 0.44, 0.32, dark, a)
    if (i % 2) hull.box(polar(18.83, -0.47, a), 0.66, 0.066, 0.12, i % 3 ? ice : gold, a, emission)
    if (i % 8 !== 4) continue
    hull.box(polar(18.3, 0.12, a), 1.16, 2.68, 1.32, dark, a)
    hull.box(polar(18.82, -0.24, a), 0.92, 2.53, 1.38, steel, a)
    hull.box(polar(19.51, 0.11, a), 0.36, 1.45, 0.09, 0x10202e, a)
    hull.box(polar(19.57, 0.19, a), 0.101, 1.04, 0.08, ice, a, emission)
    hull.box(polar(18.38, 1.48, a), 1.22, 0.15, 1.24, trim, a)
    hull.box(polar(18.38, 1.63, a), 0.8, 0.12, 0.8, gold, a, emission)
    const arc = Array.from({ length: 13 }, (_, j) =>
      polar(18.02 * Math.cos(j * 0.126), 13.81 * Math.sin(j * 0.126), a),
    )
    hull.pipe(arc, 0.078, steel, metal, 48)
    hull.pipe(
      arc.map((v) => v.multiplyScalar(1.005)),
      0.021,
      color(0x43bce0, 0.96),
      emission,
      48,
      4,
    )
    if (i % 16 === 4)
      hull.pipe([polar(1.2, 10, a), polar(3.1, 12, a), polar(8.93, 11.91, a)], 0.059, ice, emission)
    for (let j = 2; j < 10; j += 2) hull.ball(arc[j], 0.11, ice)
  }
  hull.drum(V(0, 13.8), 1.5, 0.29, steel, metal, 2)
  hull.ring(V(0, 13.97), 1.4, 0.082, ice)
  hull.drum(V(0, 14.11), 0.43, 0.44, dark)
  hull.ball(V(0, 14.45), 0.18, gold)
  hull.build(scene, 7, pick)

  const bridge = new Batch()
  for (let i = 0; i < 96; i++) {
    const a = (i * TAU) / 96
    bridge.box(polar(12, 0.34, a), 0.842, 0.34, 1.81, dark, a)
    bridge.box(polar(12, 0.511, a), 0.726, 0.025, 1.49, steel, a)
    bridge.box(polar(12, 0.529, a), 0.56, 0.009, 0.98, 0x226885, a, glass)
    if (i % 3 === 0) bridge.box(polar(12.85, 0.56, a), 0.32, 0.08, 0.12, gold, a, emission)
  }
  for (const r of [11.16, 12.84]) bridge.ring(V(0, 0.539), r, 0.024, ice, emission, 0, 128)
  for (let j = 0; j < 4; j++) {
    const a = (j * TAU) / 4
    for (let i = 2; i < 18; i++) {
      bridge.box(polar(i, 0.32, a), 1.79, 0.39, 0.991, steel, a)
      bridge.box(polar(i, 0.518, a), 1.36, 0.016, 0.87, 0x344857, a)
    }
    for (const s of [-1, 1])
      bridge.box(
        V(0.82 * s, 0.535, 9.6).applyAxisAngle(V(0, 1), a),
        0.055,
        0.036,
        15.9,
        ice,
        a,
        emission,
      )
  }
  for (let i = 0; i < 4; i++) {
    const z = 16.84 + i * 0.85
    bridge.pipe(
      [
        V(-2, 0.4, z),
        V(-1.85, 2.45, z),
        V(-1.2, 3.1, z),
        V(1.2, 3.1, z),
        V(1.85, 2.45, z),
        V(2, 0.4, z),
      ],
      0.24,
      dark,
      metal,
      18,
    )
    bridge.box(V(0, 3.34, z), 2.5, 0.08, 0.25, steel)
    for (const s of [-1, 1])
      bridge.box(V(s * 2.1, 1.45, z), 0.083, 1.69, 0.16, i === 3 ? gold : ice, 0, emission)
  }
  bridge.box(V(0, 1.61, 18.32), 3.57, 2.97, 2.12, steel)
  for (const s of [-1, 1]) {
    bridge.box(V(0.74 * s, 1.6, 19.45), 1.41, 2.38, 0.19, dark)
    bridge.box(V(0.74 * s, 1.99, 19.57), 0.78, 0.16, 0.06, ice, 0, emission)
    bridge.box(V(0.08 * s, 1.36, 19.56), 0.05, 1.76, 0.05, gold, 0, emission)
  }
  for (let j = 0; j < 9; j++) {
    bridge.box(V(0, 0.38 - 0.18 * j, 19.72 + 0.44 * j), 3.93, 0.32, 0.54, steel)
    for (const sign of [-1, 1])
      bridge.box(V(sign * 1.84, 0.55 - 0.18 * j, 19.82 + 0.44 * j), 0.17, 0.024, 0.28, gold, 0, emission)
  }
  bridge.build(scene)
}

export function reactor(scene: T.Scene, pick: Picker) {
  const base = new Batch(),
    spiral = new Batch()
  for (const [y, r, h] of [
    [0.36, 2.86, 0.64],
    [0.84, 2.3, 0.41],
    [1.29, 1.96, 0.54],
    [9.8, 1.46, 0.68],
    [10.43, 1.04, 0.34],
  ]) {
    base.drum(V(0, y), r, h, 0x426178, metal, r * 1.12)
    base.ring(V(0, y + 0.51 * h), r, 0.051, gold)
    base.ring(V(0, y - 0.18 * h), r * 1.07, 0.054, ice)
  }
  base.drum(V(0, 5.63), 1.16, 8.32, 0x13768a, glass)
  base.drum(V(0, 7.55), 0.094, 12.09, color(0xc4ffff, 3), emission)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    const points = [
      polar(2.01, 1.31, a),
      polar(1.42, 2.63, a),
      polar(1.19, 8.2, a),
      polar(1.51, 9.81, a),
    ]
    base.pipe(points, 0.123, 0x547387)
    base.pipe(
      points.map((p) => p.add(polar(0.12, 0, a))),
      0.027,
      gold,
      emission,
    )
    for (let j = 0; j < 5; j++) base.box(polar(1.71, 1.65 + j * 0.14, a), 0.5, 0.042, 0.21, 0x83b7bc, a)
  }
  for (let i = 0; i < 2; i++) {
    const helix = Array.from({ length: 80 }, (_, j) =>
      polar(0.8, 1.1 + j * 0.108, j * 0.186 + i * Math.PI),
    )
    spiral.pipe(helix, 0.108, i ? ice : gold, emission, 119)
    helix.forEach((p, j) => {
      if (j % 3 === 0) spiral.pipe([p, V(0, p.y)], 0.029, ice, emission, 2)
    })
  }
  base.build(scene, 6, pick)
  const rotors = [new T.Group(), new T.Group()]
  rotors.forEach((group, i) => {
    scene.add(group)
    const y = i ? 8.62 : 6.6,
      r = i ? 2.58 : 3.24
    spiral.ring(V(0, y), r, 0.11, 0x48667b, metal)
    spiral.ring(V(0, y), r + 0.1, 0.048, i ? gold : ice)
    spiral.ring(V(0, y + 0.16), r - 0.18, 0.025, i ? ice : gold)
    for (let j = 0; j < 36; j++) {
      const a = (TAU * j) / 36
      spiral.box(
        polar(r, y + 0.17, a),
        0.11,
        j % 6 ? 0.081 : 0.28,
        0.14,
        j % 6 ? ice : gold,
        a,
        emission,
      )
    }
    spiral.build(group, 6, pick)
    group.rotation.z = i ? 0.084 : -0.058
  })
  return rotors
}
