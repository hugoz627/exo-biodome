import * as T from 'three'
import { Batch, ice, gold, metal, emission, instance, color, polar } from './geometry'
import { routes, V, platforms, TAU, hasPier, ground } from './model'
import { casting } from './site'
import { weathered } from './materials'

export function walkways(scene: T.Scene) {
  const bridge = new Batch()
  const posts: T.Vector3[] = [],
    lamps: T.Vector3[] = []
  const clear = weathered(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.11,
      ior: 1.51,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      clearcoat: 0.78,
    }),
  )
  // 各段共享相邻横断面，避免转弯和爬升时留下三角裂缝
  routes.forEach(({ points, width, raised }, index) => {
    const normals = points.map((p, i) => {
      const d = (points[i + 1] ?? p).clone().sub(points[i - 1] ?? p)
      return V(d.z, 0, -d.x).normalize()
    })
    const side = (i: number, d: number, h: number) =>
      points[i].clone().addScaledVector(normals[i], d).add(V(0, h))
    const half = width / 2
    for (let j = 1; j < points.length; j++) {
      const p = points[j],
        a = Math.atan2(-normals[j].z, normals[j].x)
      const panel = (w: number, y: number, thickness: number) => {
        const g = new T.BoxGeometry(2, 1, 2)
        const pos = g.attributes.position
        for (let i = 0; i < pos.count; i++) {
          const q = side(pos.getZ(i) > 0 ? j : j - 1, w * pos.getX(i), y + thickness * (pos.getY(i) - 0.5))
          pos.setXYZ(i, q.x, q.y, q.z)
        }
        g.computeVertexNormals()
        return g
      }
      const transparent = raised && p.y > 7
      bridge.add(
        panel(half, -index * 0.003, transparent ? 0.17 : 0.48),
        transparent ? 0x7cdfe6 : 0x35516a,
        transparent ? clear : metal,
      )
      bridge.box(p.clone().add(V(0, -0.17)), width + 0.22, 0.34, 0.145, 0x6b8898, a)
      if (transparent) {
        for (const sign of [-1, 1]) {
          bridge.box(side(j, sign * (half - 0.55), 0.004), 0.48, 0.04, 0.24, 0x6e909b, a)
          bridge.box(side(j, sign * (half - 0.55), 0.028), 0.19, 0.018, 0.055, ice, a, emission)
        }
      }
      if (!transparent) {
        bridge.add(panel(half - 0.48, 0.024 - index * 0.003, 0.04), index === 5 ? 0x947268 : 0x5f7c8b)
        for (let k = -1; k <= 1; k++)
          bridge.box(
            p
              .clone()
              .addScaledVector(normals[j], k * 0.33)
              .add(V(0, 0.038)),
            0.195,
            0.023,
            0.074,
            k === 0 && j % 3 === 0 ? gold : 0x172939,
            a,
            k === 0 && j % 3 === 0 ? emission : metal,
          )
      }
      if (!raised && j % 4 === 1 && ground(p.x, p.z) < 0.1) {
        for (const sign of [-1, 1]) {
          const head = side(j, sign * (half - 0.5), -0.36)
          bridge.pipe([head.clone().setY(-4), head], 0.21, 0x65859b, metal, 1, 9)
          bridge.ring(head, 0.27, 0.047, ice)
        }
      }
      if (raised && hasPier(p, j)) {
        const foot = p.clone().setY(-0.4)
        for (const s of [-1, 1]) {
          const head = side(j, s * (half - 0.2), -0.17)
          bridge.pipe(
            [foot.clone().addScaledVector(normals[j], s * 0.86), p.clone().add(V(0, -3)), head],
            0.34,
            0x42617c,
            metal,
            9,
          )
          bridge.ring(head, 0.39, 0.072, ice)
        }
      }
    }
    for (const sign of [-1, 1]) {
      const track = (y: number, d = 0) => points.map((_, i) => side(i, (half - 0.15 + d) * sign, y))
      const outer = track(0)
      const n = points.length * 2
      bridge.pipe(track(-0.22), 0.205, 0x486682, metal, n, 8)
      bridge.pipe(track(-0.28, 0.2), 0.046, ice, emission, n)
      bridge.pipe(track(0.034, -0.19), 0.038, color(0x69d8f9, 1.55), emission, n)
      let rail: T.Vector3[] = []
      function finish() {
        if (rail.length >= 2) {
          for (const [dy, r] of [
            [1.17, 0.079],
            [0.55, 0.027],
            [0.26, 0.027],
            [1.09, 0.022],
          ]) {
            bridge.pipe(
              rail.map((p) => p.clone().add(V(0, dy))),
              r,
              dy === 1.09 ? ice : 0xadc3d1,
              dy === 1.09 ? emission : metal,
              rail.length * 2,
              dy > 1 ? 10 : 6,
            )
          }
        }
        rail = []
      }
      outer.forEach((p, j) => {
        const gap =
          !raised &&
          (Math.hypot(p.x, p.z) < 18 ||
            routes.some(
              (r, k) =>
                k !== index && r.points.some((q) => p.distanceToSquared(q) < (r.width * 0.5 + 0.8) ** 2),
            ) ||
            platforms.some((q) => q.distanceTo(p) < 5.6))
        if (gap) {
          finish()
          return
        }
        rail.push(p)
        posts.push(p)
        if (j % 3 === 0) lamps.push(p.clone().add(V(0, 1.19)))
      })
      finish()
    }
  })
  for (const p of platforms) {
    const terrace = new T.Group()
    terrace.position.copy(p)
    const b = new Batch()
    casting(b, -0.49, 5.6, 1, 0x507389)
    b.ring(V(0, -0.19), 5.63, 0.073, ice)
    for (let j = 0; j < 24; j++)
      b.box(
        polar(4.85, 0.034, (j * TAU) / 24),
        0.86,
        0.05,
        0.115,
        j % 4 ? ice : gold,
        (j * TAU) / 24,
        emission,
      )
    b.build(terrace)
    scene.add(terrace)
  }
  bridge.build(scene)
  // 小型导引灯共享平滑的磨砂灯罩和嵌环
  const cover = new T.LatheGeometry(
    [
      [0, -0.083],
      [0.101, -0.083],
      [0.114, -0.032],
      [0.114, 0.013],
      [0.092, 0.052],
      [0.046, 0.068],
      [0, 0.071],
    ].map(([x, y]) => new T.Vector2(x, y)),
    20,
  )
  instance(scene, cover, new T.MeshBasicMaterial(), lamps.length, (obj, i) => {
    obj.position.copy(lamps[i])
    return i % 2 ? ice : gold
  })
  const postGeometry = new T.LatheGeometry(
    [
      [0.105, -0.17],
      [0.105, 0.17],
      [0.052, 0.28],
      [0.052, 1.03],
      [0.089, 1.06],
      [0.089, 1.18],
    ].map(([x, y]) => new T.Vector2(x, y)),
    8,
  )
  const postMetal = metal.clone()
  postMetal.vertexColors = false
  instance(scene, postGeometry, postMetal, posts.length, (obj, i) => {
    obj.position.copy(posts[i])
    return color(0x9baec1)
  })
}
