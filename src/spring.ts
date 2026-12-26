import * as T from 'three'
import { TAU, V, ground, pool, spires } from './model'
import {
  Batch,
  polar,
  ice,
  color,
  range,
  rand,
  stone,
  boulder,
  project,
  surface,
  particles,
  instance,
  type Picker,
} from './geometry'
import { maps, weathered } from './materials'
import { fallShader, mineralShader, waterShader } from './shaders'

export function spring(scene: T.Scene, pick: Picker, hdr: T.Texture) {
  const b = new Batch(),
    mineral = mineralShader()
  const quartz = weathered(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.164,
      clearcoat: 1,
      clearcoatRoughness: 0.082,
      ior: 1.62,
      transmission: 0.56,
      thickness: 1.22,
      attenuationColor: 0x9bdcff,
      attenuationDistance: 2.1,
      iridescence: 0.34,
      ...maps('stone'),
      normalScale: new T.Vector2(0.049, 0.049),
    }),
  )
  // 远处的晶簇保留彩色内核和清漆高光，近距离才绘制屏幕空间透射通道
  const distant = quartz.clone()
  distant.transmission = 0
  distant.transparent = true
  distant.opacity = 0.39
  distant.depthWrite = false
  let crystal: T.Mesh
  for (const [x, z, h, r] of spires) {
    const y = Math.max(-0.84, ground(x, z) - 0.36)
    for (let i = 0; i < 6; i++) {
      const p = polar(i ? r * 1.18 : 0, y, i * 2.4).add(V(x, 0, z))
      const s = i ? range(0.43, 0.88) : 1.35
      b.add(
        boulder(22, i)
          .scale(r * s, r * 0.76 * s, r * s)
          .translate(...p.toArray()),
        i % 2 ? 0x464272 : 0x36647a,
        stone,
      )
    }
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4,
        scale = j ? range(0.21, 0.73) : 1
      const base = V(x, y - 0.52, z).add(polar(j ? range(0.63, 1.27) * r : 0, 0, a))
      const length = h * scale,
        w = r * scale
      const tilt = range(0.21, 0.55) * (j ? 1 : 0.34)
      const angles = Array.from({ length: 6 }, (_, i) => a + (TAU * i) / 6 + range(-0.14, 0.14))
      const sides = angles.map((u, i) =>
        polar(w * range(0.83, 1.05), 0.76 + 0.094 * Math.sin(u + a) + 0.025 * Math.sin(5 * i), u),
      )
      const tint = j % 3 === 0 ? 0xa88bfa : j % 3 === 1 ? 0x45e1fe : 0xf989df
      // 各柱面留窄倒角，晶顶按每个棱的独立生长高度斜切
      function prism(core: boolean) {
        const g = surface(18, 5, (_, t, i, k) => {
          const side = Math.floor(i / 3),
            m = i % 3
          const p = sides[side].clone()
          p.lerp(sides[(side + (m === 0 ? 5 : 1)) % 6], m === 1 ? 0 : 0.055)
          const f = [0, 0.16, p.y - 0.023, p.y, 0.947, 1][k]
          const width = [0.73, 1, 0.987, 0.958, 0.25, 0.019][k] * (core ? 0.64 : 1)
          p.x *= width
          p.z *= width
          p.y = f * length * (core ? 0.86 : 1)
          return p
            .add(polar(tilt * length * f, 0, a))
            .add(V(0.19 * w * f ** 6, 0, -0.28 * w * f ** 6))
            .add(base)
        })
        b.add(
          g,
          (i) => color(tint).lerp(color(0xeefbff), g.attributes.uv.getY(i) ** 2 * 0.62),
          core ? mineral : quartz,
        )
      }
      prism(true)
      prism(false)
    }
  }
  b.build(scene, 2, (mesh, id) => {
    if (mesh instanceof T.Mesh && mesh.material === quartz) crystal = mesh
    pick(mesh, id)
  })
  const reef = weathered(
    new T.MeshStandardMaterial({ ...maps('moss'), emissive: 0x05749a, emissiveIntensity: 0.48 }),
  )
  instance(scene, boulder(13), reef, 274, (obj) => {
    obj.position.copy(pool).add(polar(rand() * 26, 0, rand() * TAU))
    obj.position.y = ground(obj.position.x, obj.position.z)
    obj.rotation.y = rand() * TAU
    obj.scale.set(range(0.35, 1.5), range(0.65, 2.76), range(0.5, 1.54))
    return color(rand() < 0.42 ? 0x7d50ff : 0x24daee)
  })
  const water = new T.Mesh(new T.CircleGeometry(37, 164).rotateX(-Math.PI / 2), waterShader(hdr))
  water.position.copy(pool).y = 0.18
  water.renderOrder = 1
  scene.add(water)
  pick(water, 3)
  const fall = fallShader()
  const wall = new Batch()
  const spray = particles(scene, 342, 3.9, 0x9beeff, true)
  spray.points.renderOrder = 3
  spray.material.opacity = 0.17
  const specks = Array.from({ length: 342 }, () => [rand(), rand(), rand()])
  for (let j = -5; j <= 5; j++) {
    const x = 51 + 3.25 * j
    const h = 21.6 - 1.84 * Math.abs(j) + range(-1, 1)
    for (let k = 0; k < 4; k++) {
      const y = k === 0 ? h : k === 1 ? 10.2 : range(2, 6) * (Math.abs(j) < 3 ? 0.42 : 1)
      const z = k === 0 ? 5 : k === 1 ? 11 : range(11, 14)
      const rock = boulder(36, j * 4 + k)
        .scale(4.37, y * 0.74, 4.31)
        .translate(x, y * 0.39, z)
      wall.add(
        project(rock, 6, true),
        (i) => color(0x365576, 0.72 + 0.24 * Math.sin(rock.attributes.position.getY(i) * 2.4)),
        stone,
      )
    }
  }
  for (const [x, y, z, w, h] of [
    [51, 22, 6, 9.2, 11.6],
    [46, 16, 6, 3, 6],
    [56, 17, 6, 3.5, 7],
    [49, 11, 12, 11.5, 11],
    [57, 10.6, 12, 3.4, 11],
    [43, 9.9, 12, 2.3, 10],
  ]) {
    const curtain = surface(52, 32, (a, t) => {
      const u = Math.sin(a)
      return V(
        x + w * 0.51 * u + 0.18 * Math.sin(6 * t + u * 5),
        y - t * t * h + 0.17 * Math.sin(11 * u + 3 * t) + 0.22 * Math.cos(4 * u),
        z + (y < 12 ? 9.6 : 6.9) * t + 0.22 * Math.cos(a) + 0.19 * Math.sin(19 * u + t * 9),
      )
    })
    wall.add(curtain, ice, fall)
  }
  wall.build(scene, 3, pick)
  const rings = Array.from({ length: 3 }, () => {
    const ring = new T.Mesh(
      new T.TorusGeometry(1, 0.006, 5, 84).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: ice, transparent: true, depthWrite: false }),
    )
    ring.position.copy(pool).y = 0.23
    ring.renderOrder = 2
    scene.add(ring)
    return ring
  })
  return (life: number, eye: T.Vector3) => {
    crystal.material = eye.distanceTo(pool) < 36 ? quartz : distant
    specks.forEach(([a, b, c], i) => {
      const t = (life * 0.42 + b) % 1,
        lower = i % 3 !== 0
      spray.positions.setXYZ(
        i,
        51 + (a - 0.5) * (lower ? 19 : 12),
        (lower ? 0.31 : 10.9) + c * t * 4,
        (lower ? 21 : 12) + t * 4 * Math.sin(i + life),
      )
    })
    spray.positions.needsUpdate = true
    rings.forEach((r, i) => {
      const f = (life * 0.23 + i / 3) % 1
      r.scale.setScalar(0.2 + f * 8)
      r.material.opacity = 0.37 * (1 - f)
    })
  }
}
