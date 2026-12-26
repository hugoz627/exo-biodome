import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, TAU, islands, flock, nest, trunks } from './model'
import {
  Batch,
  boulder,
  erosion,
  metal,
  moss,
  stone,
  color,
  polar,
  rand,
  range,
  instance,
  surface,
  gold,
  ice,
  pink,
  emission,
  particles,
  type Picker,
} from './geometry'
import { maps, weathered } from './materials'
import { shaftShader } from './shaders'
import { casting } from './site'

function tree(b: Batch, root: T.Vector3, h: number) {
  const center = (t: number) => root.clone().add(V(0.16 * h * Math.sin(t * 4), t * h, 0.19 * h * t))
  b.add(
    surface(24, 18, (a, t) =>
      center(t).add(polar(h * (0.044 + 0.094 * (1 - t) ** 5 + 0.012 * Math.sin(5 * a + t * 8)), 0, a)),
    ),
    0x73537b,
    stone,
  )
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      t = range(0.37, 0.85),
      p = center(t)
    const end = p.clone().add(polar(h * range(0.23, 0.58), h * range(0.18, 0.39), a))
    const elbow = p
      .clone()
      .lerp(end, 0.62)
      .add(V(0, -h * 0.09))
    b.pipe([p, elbow, end], h * 0.029, 0x745478, stone, 8)
    const s = range(0.19, 0.33) * h
    const crown = boulder(21, a)
      .scale(s, 0.47 * s, s)
      .translate(...end.toArray())
    b.add(crown, (k) => color(i % 3 ? 0x039982 : 0xdb5181, 0.5 + 0.81 * crown.attributes.uv.getY(k)), moss)
    for (let j = 0; j < 11; j++) {
      const top = end.clone().add(polar(s * rand(), s * 0.32, j * 2.4))
      const leaf = surface(4, 5, (u, t) => {
        const q = j * 2.4 + t * 0.33
        return top
          .clone()
          .add(polar(s * 0.77 * t, s * (0.74 * t - 0.37 * t * t + 0.075 * Math.sin(u)), q))
          .add(polar(s * 0.17 * Math.cos(u) * Math.sin(Math.PI * t), 0, q + 1.57))
      })
      b.add(
        leaf,
        (k) =>
          color(i % 3 ? 0x0c7257 : 0xc04a69).lerp(
            color(i % 3 ? 0x81fdb5 : 0xffb380),
            Math.floor(k / 5) * 0.18,
          ),
        moss,
      )
      b.ball(top, 0.076, i % 2 ? gold : ice, emission, 1.8)
    }
  }
}
export function terraces(scene: T.Scene, pick: Picker) {
  const b = new Batch(),
    beam = shaftShader(true),
    anchorage = new Batch()
  const rock = stone.clone()
  rock.vertexColors = false
  return islands.map(([x, z, y, r], index) => {
    const group = new T.Group()
    group.position.set(x, y, z)
    scene.add(group)
    const body = surface(104, 54, (a, t) => {
      const u = Math.sin(a),
        v = Math.cos(a)
      const f = erosion(u * 3, t * 6 + index, v * 3) + 0.28 * erosion(u * 7, t * 13, v * 7)
      const w =
        r * (0.03 + 0.97 * t ** 0.69 - 0.19 * t ** 11) * (0.98 + 0.19 * f + 0.021 * Math.cos(t * 52))
      return polar(w, r * (-1.17 * (1 - t) + 0.071 * f - 0.045), a)
    })
    b.add(
      body,
      (i) => {
        const t = body.attributes.uv.getY(i)
        return color(0x332c52)
          .lerp(color(0x8b6478), t)
          .multiplyScalar(0.73 + 0.22 * Math.sin(t * 36))
      },
      stone,
    )
    const top = surface(96, 21, (a, t) => {
      const p = polar((1 - t) * r * (0.97 + 0.071 * Math.sin(a * 7)), 0, a)
      p.y = r * (0.066 * erosion(p.x * 0.26, index, p.z * 0.26) - 0.19 * (1 - t) ** 8)
      return p
    })
    b.add(top, (i) => color(0x29b082, 0.61 + 0.31 * Math.cos(top.attributes.position.getY(i) * 2.6)), moss)
    for (let j = 0; j < 25; j++) {
      const a = j * 2.4,
        p = polar(r * range(0.68, 0.95), -r * range(0.09, 0.23), a)
      const size = range(1, 2.46)
      b.add(
        boulder(16, j)
          .scale(size, size * range(1.2, 2.1), size)
          .translate(...p.toArray()),
        0x564b69,
        stone,
      )
      const start = p.clone().setY(-0.2)
      b.add(
        boulder(14, j)
          .scale(size, 0.94, size)
          .translate(...start.toArray()),
        0x219363,
        moss,
      )
      const h = range(0.34, 1.54) * r
      const vine = Array.from({ length: 14 }, (_, m) =>
        start.clone().add(polar(1 + 0.37 * Math.sin(0.5 * m + j), (-m * h) / 13, a + 0.15 * Math.cos(m))),
      )
      b.pipe(vine, 0.052, 0x309e84, moss, 17, 5)
      for (let m = 2; m < 14; m += 2) {
        b.ball(vine[m], 0.079, m === 12 ? gold : ice, emission, 2.57)
        const leaf = surface(5, 5, (u, t) =>
          vine[m]
            .clone()
            .add(polar(t * 0.48, 0.19 * Math.cos(u) * Math.sin(Math.PI * t) - t * t * 0.71, a + m))
            .add(polar(0.18 * Math.sin(u) * Math.sin(t * Math.PI), 0, a + m + 1.57)),
        )
        b.add(leaf, 0x47c693, moss)
      }
    }
    tree(b, polar(0.24 * r, -0.39, index), r * 0.88)
    tree(b, polar(0.55 * r, -0.49, index + 2.64), r * 0.46)
    b.build(group, 4, pick)
    instance(group, boulder(17, index), rock, 34, (obj, j) => {
      obj.position.copy(polar(range(0.57, 1.34) * r, -r * range(0.34, 1.19), j * 2.4))
      obj.rotation.set(j, j * 0.26, 0.37 * j)
      const s = range(0.11, 0.82)
      obj.scale.set(s, (1 + 0.67 * Math.sin(j)) * s, s * 0.62)
      return color(0x655477)
    })
    const anchor = new T.Group()
    anchor.position.set(x, 0, z)
    scene.add(anchor)
    for (const [h, w] of [
      [1.38, 4.3],
      [2.1, 3.82],
      [3.08, 2.1],
      [4.6, 3.45],
    ]) {
      casting(anchorage, h, w, 1.12, 0x50708e)
      anchorage.ring(V(0, h + 0.37), w, 0.107, ice)
    }
    for (let j = 0; j < 2; j++) {
      const level = 5.57 + j * 1.12,
        w = 3.6 - j * 0.67
      anchorage.ring(V(0, level), w, 0.19, 0xa3bfd2, metal)
      for (let k = 0; k < 20; k++) {
        const a = (k * TAU) / 20
        anchorage.box(polar(w, level + 0.18, a), 0.58, 0.15, 0.46, k % 4 ? ice : gold, a, emission)
      }
    }
    anchorage.build(anchor)
    for (let k = 0; k < 4; k++) {
      const g = new T.PlaneGeometry(5.6, y - 5).translate(0, (y + 5) * 0.5, 0).rotateY(Math.PI * 0.5 * k)
      anchor.add(new T.Mesh(g, beam))
    }
    const flowers = new T.Group(),
      puffs: T.Vector3[] = []
    group.add(flowers)
    for (let j = 0; j < 6; j++) {
      const root = polar(r * 0.66, -0.4, (j * TAU) / 6)
      const end = root.clone().add(polar(0.79, range(2, 4.3), j))
      puffs.push(end)
      b.pipe([root, root.clone().lerp(end, 0.55).add(V(0.61, 0)), end], 0.066, gold, emission, 9)
      b.ball(end, 0.24, gold)
      for (let k = 0; k < 42; k++) {
        const t = k / 21 - 1
        const tip = polar(Math.sqrt(1 - t * t), t, k * 2.4)
          .multiplyScalar(range(0.51, 0.93))
          .add(end)
        b.pipe([end, tip], 0.014, ice, emission, 1, 3)
        if (k % 2 === 0) b.ball(tip, 0.049, 0xffe299)
      }
    }
    b.build(flowers, 5, pick)
    return { group, flowers, puffs, y, index }
  })
}

export function plankton(scene: T.Scene, pick: Picker) {
  const rays = Array.from({ length: 24 }, (_, i) => ({
    p: nest.clone().add(polar(range(9, 33), range(-13, 14), (TAU * i) / 24)),
    v: polar(5, range(-1, 1), (TAU * i) / 24 + 1.57),
  }))
  const body = new Batch()
  const wing = surface(36, 44, (a, t) => {
    const u = t * 2 - 1,
      w = (1 - u * u) ** 0.64
    return V(
      u * 3.46,
      0.38 * Math.sin(a) * w * (0.21 + 0.84 * Math.exp(-u * u * 29)) + 0.31 * u * u,
      Math.cos(a) * w * (0.65 + 0.69 * Math.exp(-u * u * 12)) - 1.1 * u * u,
    )
  })
  const membrane = weathered(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.71,
      depthWrite: false,
      side: T.DoubleSide,
      roughness: 0.28,
      clearcoat: 0.66,
      emissive: 0x165390,
    }),
    'swim',
  )
  membrane.forceSinglePass = true
  body.add(
    wing,
    (i) => {
      const t = wing.attributes.uv.getY(i),
        u = wing.attributes.uv.getX(i)
      return color(0x253b94).lerp(ice, 0.22 + 0.57 * Math.abs(2 * t - 1) + 0.21 * Math.cos(45 * u + 13 * t))
    },
    membrane,
  )
  for (const s of [-1, 1]) {
    body.ball(V(s * 0.28, 0.13, 0.94), 0.119, gold)
    const tail = Array.from({ length: 25 }, (_, j) =>
      V(s * (0.11 + 0.015 * j), 0.12 * Math.sin(j * 0.31), -1 - j * 0.196),
    )
    body.pipe(tail, 0.033, ice, emission, 30, 5)
    body.pipe(
      [V(s * 0.26, 0, 1.05), V(s * 0.46, 0.02, 1.4), V(s * 0.34, 0.12, 1.74)],
      0.085,
      ice,
      emission,
      10,
    )
  }
  const temp = new T.Object3D()
  const schools = [...body.parts.entries()].map(([m, parts]) => {
    const batch = instance(
      scene,
      mergeGeometries(parts),
      m === emission ? weathered(emission.clone(), 'swim') : m,
      rays.length,
      (obj, i) => color(i % 5 ? 0x8fffff : 0xff9acc, 1.93),
    )
    batch.frustumCulled = false
    pick(batch, 1)
    return batch
  })
  const bells = new Batch()
  const tissue = weathered(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.28,
      clearcoat: 0.79,
      transparent: true,
      opacity: 0.49,
      depthWrite: false,
      emissive: 0x683366,
    }),
  )
  const bell = surface(48, 14, (a, t) =>
    polar(
      Math.cos(t * 1.57) * (0.85 + 0.068 * Math.cos(a * 12) * (1 - t)),
      Math.sin(t * 1.57) * 0.82 + 0.058 * Math.sin(a * 12),
      a,
    ),
  )
  bells.add(bell, (i) => color(0x4ad2ff).lerp(pink, bell.attributes.uv.getY(i)), tissue)
  bells.ball(V(0, 0.32), 0.29, pink, emission, 0.83)
  for (let i = 0; i < 9; i++)
    bells.pipe(
      Array.from({ length: 11 }, (_, j) =>
        polar(0.42 + 0.15 * Math.sin(i + 0.47 * j), -j * (0.14 + 0.04 * Math.cos(i)), 2.4 * i + 0.11 * j),
      ),
      0.018,
      i % 3 ? pink : ice,
      emission,
      14,
      4,
    )
  const swarm = Array.from({ length: 27 }, (_, i) => {
    const [x, z, h, r] = trunks[i]
    return polar(r * 0.76, h * 0.49, i * 2.4).add(V(x, 0, z))
  })
  const jelly = [...bells.parts.entries()].map(([m, parts]) => {
    const batch = instance(scene, mergeGeometries(parts), m, swarm.length, () => color(0xffffff))
    batch.frustumCulled = false
    return batch
  })
  const sparks = particles(scene, 1080, 0.116, color(0xffbe51, 2.42))
  const seeds = Array.from({ length: 1080 }, () => V(range(-81, -15), range(0.9, 18), range(-23, 67)))
  function move(dt: number, t: number, lure?: T.Vector3) {
    flock(rays, dt, lure)
    rays.forEach(({ p, v }, i) => {
      temp.position.copy(p)
      temp.lookAt(p.clone().add(v))
      temp.scale.setScalar(1 + 0.26 * Math.sin(i * 4))
      temp.updateMatrix()
      for (const m of schools) m.setMatrixAt(i, temp.matrix)
    })
    temp.rotation.set(0, 0, 0)
    swarm.forEach((p, i) => {
      temp.position
        .copy(p)
        .add(V(0.5 * Math.sin(i + t * 0.31), 1.4 * Math.sin(i + t * 0.61), 0.3 * Math.cos(i + t * 0.41)))
      const s = 0.86 + 0.26 * Math.sin(i)
      temp.scale.set(s, s * (1 + 0.17 * Math.cos(t * 2 + i)), s)
      temp.updateMatrix()
      for (const m of jelly) m.setMatrixAt(i, temp.matrix)
    })
    for (const m of [...jelly, ...schools]) m.instanceMatrix.needsUpdate = true
    seeds.forEach(({ x, y, z }, i) =>
      sparks.positions.setXYZ(
        i,
        x + 1.4 * Math.sin(0.54 * t + i),
        y + Math.sin(t * 0.68 + i),
        z + Math.cos(i + 0.39 * t),
      ),
    )
    sparks.positions.needsUpdate = true
  }
  return { move, rays }
}
