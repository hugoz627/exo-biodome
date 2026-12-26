import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, TAU, ground, trunks, nearest, clamp, smoothstep } from './model'
import {
  Batch,
  combine,
  polar,
  range,
  rand,
  color,
  ice,
  gold,
  pink,
  emission,
  boulder,
  instance,
  stone,
  surface,
  particles,
  type Picker,
} from './geometry'
import { maps, weathered } from './materials'

function frond(a: number, length: number, width: number, curl: number) {
  // 薄草叶一面双绘，蕨叶中央增加一条脊线
  const wide = width > 0.06,
    cols = wide ? 3 : 2,
    rows = wide ? 8 : 5
  const g = new T.PlaneGeometry(1, 1, cols - 1, rows)
  const { position: p } = g.attributes
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / cols) / rows,
      u = ((i % cols) * 2) / (cols - 1) - 1
    const w = width * Math.sin(Math.PI * t) ** 0.78,
      theta = a + 0.5 * t
    const v = polar(
      length * t * t * 0.71,
      length * (t - curl * t ** 3) + 0.27 * w * (1 - Math.abs(u)),
      theta,
    ).add(polar(w * u, 0, theta + 1.57))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}
function shrub() {
  const b = new Batch()
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4
    b.add(frond(a, range(0.68, 1.7), range(0.08, 0.2), range(0.19, 0.51)), (i) => {
      const t = Math.floor(i / 3) / 8
      return color(0x092738).lerp(color(i % 3 === 1 ? 0x92fff6 : 0x2ceac5), t ** 1.82)
    })
  }
  return mergeGeometries([...b.parts.values()][0])
}
export function meadow(scene: T.Scene) {
  const beds: T.Vector3[] = []
  for (let i = 0; i < 3900; i++) {
    const p = polar(Math.sqrt(range(320, 10300)), 0, rand() * TAU)
    if (nearest(p.x, p.z).gap < 0.49 || nearest(p.x, p.z, true).gap < 0.36) continue
    p.y = ground(p.x, p.z) - 0.12
    beds.push(p)
  }
  const leaves = weathered(
    new T.MeshStandardMaterial({
      roughness: 0.61,
      side: T.DoubleSide,
      vertexColors: true,
      emissive: 0x085349,
      emissiveIntensity: 0.19,
    }),
    'wind',
  )
  const grass = mergeGeometries(
    Array.from({ length: 6 }, (_, j) => frond(j * 2.4, range(0.65, 1.3), 0.044, 0.16)),
  )
  const meadow = weathered(
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      roughness: 0.73,
      emissive: 0x086952,
      emissiveIntensity: 0.1,
    }),
    'wind',
  )
  const scatter = (n: number, g: T.BufferGeometry, m: T.Material, rock = false) => {
    const batch = instance(scene, g, m, n, (obj, i) => {
      const p = beds[(i + (g === grass ? 760 : rock ? 1520 : 0)) % beds.length]
      obj.position.copy(p)
      obj.rotation.y = rand() * TAU
      let s = range(0.49, 1.42) * (p.x < 0 ? 1.19 : 1)
      if (rock) s *= 1.13
      obj.scale.set(s, s * range(0.6, rock ? 0.95 : 1.7), s)
      return rock
        ? color(p.y < -0.1 ? 0x2ceacf : 0x305867, range(0.42, 1.22))
        : color(
            m === leaves ? (i % 4 ? 0x88ffeb : 0xfeb4d8) : i % 6 ? 0x32b697 : 0x9cf2ad,
            range(0.62, 1.31),
          )
    })
    batch.castShadow = rock
  }
  scatter(760, shrub(), leaves)
  scatter(beds.length - 760, grass, meadow)
  const basalt = stone.clone()
  basalt.vertexColors = false
  scatter(480, boulder(11), basalt, true)
  // 每簇小菌由几株不同年龄的弯柄和卷边菌盖组成
  const young = new Batch()
  for (let j = 0; j < 4; j++) {
    const p = polar(0.55, 0, j * 2.4),
      h = range(0.33, 1.08)
    young.add(
      surface(8, 4, (a, t) =>
        p
          .clone()
          .add(polar(0.038 + 0.024 * t, t * h, a))
          .add(V(0.16 * t * t, 0)),
      ),
      (i) => color(0x674884).lerp(ice, i / 62),
    )
    young.add(
      surface(14, 6, (a, t) =>
        p
          .clone()
          .add(V(0.16, h))
          .add(
            polar(
              (1 - t) * 0.38 * h,
              h * (0.31 * Math.sin(t * 1.8) - 0.09 + 0.025 * Math.sin(a * 4) * (1 - t)),
              a,
            ),
          ),
      ),
      (i) => color(0x904ddb).lerp(ice, 0.05 + 0.84 * (1 - i / 105) ** 4),
    )
  }
  const sprouts = weathered(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), 'wind')
  const roots = beds.filter((p) => p.x < 0 && p.z > -46)
  const baby = instance(scene, combine([...young.parts.values()][0]), sprouts, 320, (obj, i) => {
    obj.position.copy(roots[i % roots.length])
    obj.rotation.y = rand() * TAU
    obj.scale.setScalar(range(0.6, 1.64))
    return color(i % 3 ? 0x67edff : 0xff74e3, 1.35)
  })
  return baby
}

export function grove(scene: T.Scene, pick: Picker) {
  const b = new Batch(),
    mark = V()
  const bark = weathered(
    new T.MeshStandardMaterial({
      ...maps('bark'),
      vertexColors: true,
      roughness: 0.87,
      side: T.DoubleSide,
    }),
  )
  const palettes = [
    [0x38fcf6, 0x106899, 0x182b80],
    [0xff74cd, 0xb02983, 0x5a1a89],
    [0x55cfff, 0x2545b3, 0x312077],
    [0xffb970, 0xba446b, 0x801851],
  ]
  const caps = palettes.map(([edge]) =>
    weathered(
      new T.MeshPhysicalMaterial({
        ...maps('mantle'),
        vertexColors: true,
        side: T.DoubleSide,
        clearcoat: 0.43,
        clearcoatRoughness: 0.38,
        roughness: 0.62,
        emissive: edge,
        emissiveIntensity: 1.68,
        sheen: 0.72,
        sheenColor: edge,
      }),
    ),
  )
  const tissue = weathered(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.42,
      clearcoat: 0.21,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    }),
  )
  const spots = particles(scene, 520, 1.3, 0x6fffe3, true)
  spots.material.opacity = 0.21
  trunks.forEach(([x, z, h, r], index) => {
    const big = h >= 15,
      phase = range(0, TAU)
    const k = [0, 1, 2, 0, 2, 1, 0, 2, 1, 3][index % 10]
    const [edge, mid, base] = palettes[k]
    const pigment = color(edge, 1.78)
    const root = V(x, ground(x, z) - 0.51, z)
    const center = (t: number) =>
      root.clone().add(polar(r * (0.21 * Math.sin(4 * t + phase) - 0.21 * Math.sin(phase)), h * t, phase))
    const top = center(1)
    const stem = surface(big ? 72 : 40, big ? 28 : 18, (a, t) => {
      const ridge = (0.5 + 0.5 * Math.sin(7 * a + t * 4 + phase)) ** 3
      const width =
        0.104 + 0.037 * ridge + (0.13 + 0.31 * ridge) * (1 - t) ** 9 + 0.011 * Math.sin(a * 14 - 3 * t)
      return center(t).add(polar(r * (width * (1 - t ** 7) + 0.158 * t ** 7), -0.267 * r * t, a))
    })
    b.add(
      stem,
      (i) => {
        const t = stem.attributes.uv.getY(i)
        return color(0x3e3151)
          .lerp(color(0xc690c5), smoothstep(t, 0.02, 0.85))
          .lerp(pigment, 0.32 * t ** 3)
      },
      bark,
    )
    if (index === 1) mark.copy(top)
    const rim = (a: number, t: number) => {
      const lobes =
        Math.sin(a * 4 + phase) * 0.068 + Math.sin(a * 7 - phase) * 0.032 + 0.008 * Math.cos(a * 29)
      const y =
        0.36 -
        0.43 * t ** 2 -
        0.118 * t ** 8 +
        (0.091 * Math.sin(3 * a + phase) + 0.061 * Math.sin(5 * a) + 0.03 * Math.sin(12 * a)) * t * t +
        0.011 * Math.sin(a * 30) * t ** 6
      return top.clone().add(polar(r * t * (1 + lobes * t), y * r, a))
    }
    const count = big ? 176 : 112
    const cap = surface(count, big ? 22 : 14, (a, t) => rim(a, 1 - t))
    b.add(
      cap,
      (i) => {
        const t = 1 - cap.attributes.uv.getY(i),
          a = TAU * cap.attributes.uv.getX(i)
        const vein = 0.5 + 0.5 * Math.sin(a * 36 + 4 * t + Math.sin(a * 11))
        return color(base)
          .lerp(color(mid), 0.33 + 0.52 * Math.sin(t * 3.8))
          .lerp(pigment, clamp(t ** 16 + 0.12 * vein ** 4 * t, 0, 1))
      },
      caps[k],
    )
    // 褶片沿半径逐渐加深，外侧收拢到半透明薄唇
    const n = big ? 288 : 160
    const gill = surface(n, 12, (a, t, i) => {
      const q = 0.14 + 0.85 * t
      const v = rim(a, q)
      v.y -= r * (0.075 + 0.56 * (1 - t) ** 1.55 + 0.108 * (i % 4 === 2 ? 1 : 0.17) * Math.sin(Math.PI * t))
      return v
    })
    b.add(
      gill,
      (i) => {
        const t = gill.attributes.uv.getY(i),
          ridge = (i % (n + 1)) % 4 === 2
        return color(base, 0.48).lerp(pigment, (ridge ? 0.19 : 0.022) + 0.27 * t ** 4 + 0.12 * (1 - t) ** 4)
      },
      emission,
    )
    b.add(
      surface(count, 5, (a, t) =>
        rim(a, 0.99 + 0.01 * t + 0.011 * Math.sin(t * Math.PI)).add(V(0, r * (-0.077 + 0.08 * t))),
      ),
      (i) => pigment.clone().multiplyScalar(0.53 + 0.73 * Math.sin((Math.PI * i) / (6 * count))),
      tissue,
    )
    for (let j = 0; j < (big ? 21 : 9); j++) {
      const a = j * 2.4 + phase,
        p = rim(a, range(0.91, 0.99)),
        length = r * range(0.23, 1.16)
      const points = Array.from({ length: 9 }, (_, m) =>
        p
          .clone()
          .add(V(0.19 * Math.sin(0.8 * m + a), -0.082 * r - (m * length) / 8, 0.16 * Math.sin(m * 0.7))),
      )
      b.pipe(points, 0.024, pigment, emission, 12, 4)
      b.ball(points[8], range(0.054, 0.12), j % 3 ? pigment : gold, emission, 1.92)
      if (j % 2 === 0) b.ball(points[5], 0.044, pigment)
    }
  })
  for (let i = 0; i < 520; i++) {
    const [x, z, h, r] = trunks[i % trunks.length]
    spots.positions.setXYZ(i, x + range(-r, r), range(0.4, h), z + range(-r, r))
  }
  b.build(scene, 0, pick)
  return { mark, caps, spots }
}
