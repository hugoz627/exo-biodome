import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { grove, meadow, plankton, spring, terraces } from './biomes'
import { color, emission, glass, ice, particles, polar, rand, range } from './geometry'
import { Climate, TAU, V, islands, pool } from './model'
import { landscape, reactor, structure } from './site'
import { uniforms } from './shaders'

export function createWorld(canvas: HTMLCanvasElement, climate: Climate) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.967
  const scene = new T.Scene()
  const fog = new T.FogExp2(0x69305b, 0.006)
  scene.fog = fog
  const camera = new T.PerspectiveCamera(37, 1, 0.055, 550)
  const rt = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new T.Vector2(512, 512), 0.21, 0.21, 1.03)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  function resize() {
    const w = innerWidth,
      h = innerHeight
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3072000 / (w * h)))
    camera.aspect = uniforms.aspect.value = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w * scale, h * scale, false)
    composer.setSize(Math.round(w * scale), Math.round(h * scale))
  }
  resize()
  addEventListener('resize', resize)

  const targets: T.Object3D[] = []
  const pick = (mesh: T.Object3D, id: number) => {
    mesh.userData.id = id
    targets.push(mesh)
  }
  const ray = new T.Raycaster()
  function cast(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    const hits = ray.intersectObjects(targets, false)
    const hit = hits.find((h) => h.object.userData.id !== 7) ?? hits[0]
    if (hit) return { id: hit.object.userData.id as number, point: hit.point }
  }
  const sun = new T.DirectionalLight(0xffd4a8, 1.8)
  const ambient = new T.HemisphereLight(0xaccfff, 0xd391cc, 1.74)
  const rim = new T.DirectionalLight(0x5be8ff, 1.72)
  rim.position.set(-10, 12, -18)
  scene.add(ambient, sun, rim)
  const flash = new T.PointLight(0x55ffff, 0, 8)
  scene.add(flash)
  for (const [x, y, z, tint] of [
    [-6, 3, 5, 0x29ffff],
    [6, 2.8, 5, 0x309dff],
    [0, 4, 0, 0x68e4ff],
    [9, 3, 3, 0xc54bff],
  ]) {
    const lamp = new T.PointLight(tint, 17, 10)
    lamp.position.set(x, y, z)
    scene.add(lamp)
  }
  const sky = landscape(scene)
  structure(scene, pick)
  meadow(scene)
  const mushroom = grove(scene, pick)
  const rings = spring(scene, pick)
  const cliffs = terraces(scene, pick)
  const rotors = reactor(scene, pick)
  const swim = plankton(scene, pick)

  const spores = particles(scene, 1300, 0.083, color(0x28e4ff, 1.32))
  const steam = particles(scene, 78, 1.34, 0x73cdff, true)
  const drift = particles(scene, 1320, 0.155, 0xffe48b)
  const dust = particles(scene, 850, 5.6, 0xff5412, true)
  const seeds = Array.from({ length: 1450 }, () => [rand(), rand(), rand()])
  const arcs = Array.from({ length: 6 }, () => {
    const path = new T.BufferGeometry().setFromPoints(Array.from({ length: 19 }, () => V()))
    const bolt = new T.Line(
      path,
      new T.LineBasicMaterial({
        color: color(0xa8faff, 3),
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    )
    bolt.frustumCulled = false
    scene.add(bolt)
    return bolt
  })
  const scanRing = new T.Mesh(
    new T.TorusGeometry(1, 0.018, 6, 96),
    new T.MeshBasicMaterial({
      color: ice,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  const wave = new T.Mesh(
    new T.TorusGeometry(1, 0.019, 5, 128).rotateX(-Math.PI / 2),
    scanRing.material.clone(),
  )
  scene.add(scanRing, wave)
  const spray = particles(scene, 150, 0.14, ice)
  const burst = Array.from({ length: 150 }, () =>
    polar(range(0.3, 1.4), range(-0.37, 1.3), rand() * TAU),
  )
  let scanId = -1
  function scan(id: number, p: T.Vector3) {
    scanId = id
    uniforms.hit.value.copy(p)
    uniforms.age.value = 0
    flash.position.copy(p)
    flash.color.set(id === 2 ? 0xc362ff : 0x52ffed)
    spray.material.color.copy(flash.color).multiplyScalar(2)
    scanRing.position.copy(p)
  }
  let t = 0,
    life = 0
  function draw(dt: number) {
    t += dt
    const rate = climate.activity
    life += dt * rate
    climate.update(dt)
    const { light, dawn, power, pulse, storm } = climate
    const age = (uniforms.age.value += dt)
    uniforms.time.value = t
    uniforms.power.value = power
    uniforms.daylight.value = light
    uniforms.dusk.value = dawn
    uniforms.pulse.value = pulse
    uniforms.storm.value = +storm
    const angle = ((climate.hour - 12) * TAU) / 24
    uniforms.sun.value
      .set(
        Math.min(0.209, camera.aspect * 0.18) + 0.144 * Math.sin(angle),
        0.045 + 0.074 * Math.cos(angle) - 0.45 * Math.min(0, Math.cos(angle)) ** 2,
        -1,
      )
      .normalize()
    ambient.intensity = 1.15 + light * 1.01
    sun.position.set(14 * Math.cos(angle), 8 + light * 19, 8)
    sun.intensity = 1.27 + light * 2.24
    sky.position.copy(camera.position)
    fog.color.set(storm ? 0xd44824 : 0x562252).lerp(color(0xffab7d), storm ? 0.08 : light * 0.71)
    fog.density = storm ? 0.008 : 0.0033
    bloom.strength = 0.24 / Math.max(1, power)
    emission.color.setScalar(0.41 * power + 0.24)
    glass.color.setScalar((0.64 + 0.11 * Math.sin(life * 2.1)) * power + 0.04)
    glass.opacity = 0.37
    rotors.forEach((rotor, i) => (rotor.rotation.y = life * (i ? 0.41 : -0.29)))
    cliffs.forEach(({ group, flowers, y, index }) => {
      group.position.y = y + 0.32 * Math.sin(life * 0.7 + index)
      flowers.rotation.z = 0.09 * Math.sin(life * 1.6 + index)
    })
    rings.forEach((r, i) => {
      const f = (life * 0.31 + i / 3) % 1
      r.scale.setScalar(0.1 + f * 3.24)
      r.material.opacity = 0.7 * (1 - f)
    })
    swim.move(dt * rate, life, age < 3.3 && scanId < 2 ? scanRing.position : undefined)
    scanRing.visible = spray.points.visible = age < 1.57
    if (scanRing.visible) {
      scanRing.lookAt(camera.position)
      scanRing.scale.setScalar(0.15 + age * 2.8)
      scanRing.material.opacity = spray.material.opacity = 1 - age / 1.57
      const p = scanRing.position
      burst.forEach((d, i) =>
        spray.positions.setXYZ(i, p.x + d.x * age * 2, p.y + d.y * age * 2, p.z + d.z * age * 2),
      )
      spray.positions.needsUpdate = true
    }
    wave.visible = pulse > 0
    wave.position.y = 1
    wave.scale.setScalar(18 * (1 - pulse))
    wave.material.opacity = pulse
    flash.intensity = Math.max(0, 1 - age) * (42 + 18 * Math.sin(age * 32))
    const jet = 0.57 + Math.pow(0.5 + 0.5 * Math.sin(life * 1.9), 5) * 2.72
    steam.material.opacity = 0.042 * jet
    spores.material.opacity = 0.36 * power + 0.26
    drift.points.visible = climate.weather !== 0
    drift.material.color.set(storm ? 0xff832a : 0xffed8c).multiplyScalar(2)
    dust.points.visible = storm
    dust.material.opacity = 0.073
    seeds.forEach(([a, b, c], i) => {
      const theta = TAU * a + 0.28 * Math.sin(life * 0.52 + i)
      if (i < 78) {
        const u = (life * 0.52 + b) % 1
        steam.positions.setXYZ(
          i,
          pool.x + c * u * Math.sin(theta),
          0.24 + u * jet,
          pool.z + c * u * Math.cos(theta),
        )
      }
      if (i < 330) {
        const h = (life * 0.35 + b) % 1,
          r = c * (0.23 + h * 0.74)
        spores.positions.setXYZ(
          i,
          pool.x + r * Math.cos(theta),
          0.24 + jet * h,
          pool.z + r * Math.sin(theta),
        )
      } else if (i < 630) {
        const [x, z, y, r] = islands[i % 4]
        spores.positions.setXYZ(
          i,
          x + c * r * Math.sin(theta),
          0.68 + ((life * 0.3 + b) % 1) * (y - 1),
          z + c * r * Math.cos(theta),
        )
      } else if (i < 1300) {
        spores.positions.setXYZ(
          i,
          14 * b * Math.cos(theta),
          0.54 + ((life * 0.079 + c) % 1) * 5.1,
          14 * b * Math.sin(theta),
        )
      }
      if (i < 1320 && drift.points.visible) {
        const r = storm ? 19.3 + b * 9 : 15.3 * Math.sqrt(b)
        const h = storm
          ? 0.2 + c * 12 + Math.sin(a * 34 + t * 3)
          : ((c + 1 - ((life * 0.124) % 1)) % 1) * 11 * Math.sqrt(1 - (r * r) / 324)
        const dir = storm ? theta + t * 0.87 : theta
        drift.positions.setXYZ(i, r * Math.sin(dir), h, r * Math.cos(dir))
        if (i < 850 && storm) dust.positions.setXYZ(i, r * Math.sin(dir), h * 0.63, r * Math.cos(dir))
      }
    })
    for (const p of [spores, steam, drift, dust]) if (p.points.visible) p.positions.needsUpdate = true
    arcs.forEach((arc, i) => {
      arc.visible = storm
      if (!storm) return
      const tick = t * 0.71 + (i % 3) * 0.33333
      const step = Math.floor(tick)
      const a = Math.sin(step * 34 + (i % 3) * 5) * 1.21
      arc.material.opacity = 0.92 * (1 - (tick - step))
      const positions = arc.geometry.attributes.position
      for (let j = 0; j < 19; j++) {
        const f = j / 18,
          r = 14.58 + 6 * f + Math.sin(j * 7) * 0.34
        const angle = a + f * (i < 3 ? 0.54 : -0.57) + 0.023 * Math.sin(45 * j + Math.floor(t * 13))
        positions.setXYZ(
          j,
          r * Math.sin(angle),
          8.3 + Math.sin(j * 36 + t) * 0.41 + f * (i < 3 ? 4 : -6),
          r * Math.cos(angle),
        )
      }
      positions.needsUpdate = true
    })
    composer.render()
  }
  // 图鉴定位使用实际的动态坐标，在视野内选取最靠近中心的同类个体
  function locate(id: number) {
    const island = cliffs[0]
    const points = [
      [mushroom],
      swim.rays.map((ray) => ray.p),
      [V(8.7, 3.1, 2.54)],
      [pool.clone().setY(0.22)],
      [island.group.position.clone().add(V(0, -1))],
      island.puffs.map((p) => p.clone().applyMatrix4(island.flowers.matrixWorld)),
      [V(0, 5.75, 1.16)],
      [V(0, 8.28, 14.4)],
    ][id]
    const score = (p: T.Vector3) => {
      const q = p.clone().project(camera)
      return Math.abs(q.x) + Math.abs(q.y)
    }
    return points.reduce((best, p) => (score(p) < score(best) ? p : best)).clone()
  }
  return { camera, draw, cast, scan, locate }
}
