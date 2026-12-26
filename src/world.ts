import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { plankton, terraces } from './biomes'
import { grove, meadow } from './grove'
import { spring } from './spring'
import { walkways } from './walkways'
import { environment, lifeTime } from './materials'
import { shaftShader } from './shaders'
import { color, emission, detailController, ice, particles, polar, rand, range } from './geometry'
import { Climate, TAU, V, islands, pool } from './model'
import { landscape, reactor, structure } from './site'
import { uniforms } from './shaders'

export function createWorld(canvas: HTMLCanvasElement, climate: Climate) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.967
  const scene = new T.Scene()
  renderer.transmissionResolutionScale = 0.42
  renderer.shadowMap.enabled = true
  // r186 已合并 PCFSoftShadowMap 到硬件 PCF，使用 Vogel 圆盘核控制半径
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.info.autoReset = false
  const hdr = environment(renderer, scene)
  const fog = new T.FogExp2(0x69305b, 0.006)
  scene.fog = fog
  const camera = new T.PerspectiveCamera(37, 1, 0.14, 2400)
  const rt = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new T.Vector2(512, 512), 0.23, 0.34, 1.09)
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
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -115, right: 115, bottom: -116, top: 116, near: 20, far: 440 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.11
  sun.shadow.bias = -0.00023
  sun.shadow.radius = 2.34
  scene.add(ambient, sun, rim)
  let lastHour = -1
  const flash = new T.PointLight(0x55ffff, 0, 8)
  scene.add(flash)
  for (const [x, y, z, tint] of [
    [-41, 14, 32, 0x29ffff],
    [52, 10, 23, 0x309dff],
    [0, 36, -59, 0x62ffd4],
    [0, 17, 5, 0x68e4ff],
    [-25, 8, 43, 0xfa47fd],
  ]) {
    const lamp = new T.PointLight(tint, z < 0 ? 84 : 258, 45)
    lamp.position.set(x, y, z)
    scene.add(lamp)
  }
  const sky = landscape(scene)
  structure(scene, pick)
  walkways(scene)
  pick(meadow(scene), 0)
  const mushroom = grove(scene, pick)
  const waterfall = spring(scene, pick, hdr)
  const cliffs = terraces(scene, pick)
  const rotors = reactor(scene, pick)
  const swim = plankton(scene, pick)

  const detail = detailController(scene)
  const shafts = new T.Group()
  scene.add(shafts)
  const haze = shaftShader()
  haze.side = T.DoubleSide
  haze.forceSinglePass = true
  for (let i = 0; i < 23; i++) {
    const light = new T.Mesh(new T.PlaneGeometry(range(2, 9), range(48, 83)), haze)
    light.rotation.z = -0.41
    light.position.copy(polar(range(26, 80), 32, i * 2.4))
    shafts.add(light)
  }
  const spores = particles(scene, 1300, 0.29, color(0x28e4ff, 1.32))
  const steam = particles(scene, 78, 3.7, 0x73cdff, true)
  const drift = particles(scene, 1320, 0.72, 0xffe48b)
  const dust = particles(scene, 850, 28.6, 0xff5412, true)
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
  const burst = Array.from({ length: 150 }, () => polar(range(0.3, 1.4), range(-0.37, 1.3), rand() * TAU))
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
        Math.min(0.236, camera.aspect * 0.18) + 0.144 * Math.sin(angle),
        0.057 + 0.079 * Math.cos(angle) - 0.45 * Math.min(0, Math.cos(angle)) ** 2,
        -1,
      )
      .normalize()
    lifeTime.value = life
    ambient.intensity = 0.97 + light * 0.96
    sun.position.set(114 * Math.cos(angle), 110 + light * 94, 105)
    sun.intensity = 1.37 + light * 2.91
    sun.color.set(0x9abaff).lerp(color(0xffdfab), light + 0.6 * dawn)
    rim.intensity = 1.12 - light * 0.36
    scene.environmentIntensity = 0.39 + 0.46 * light
    if (lastHour !== climate.hour) {
      lastHour = climate.hour
      renderer.shadowMap.needsUpdate = true
    }
    sky.position.copy(camera.position)
    fog.color.set(storm ? 0xbf4426 : 0x4a335f).lerp(color(0xffae88), storm ? 0.07 : light * 0.45)
    const inside = 1 - T.MathUtils.smoothstep(camera.position.length(), 90, 250)
    fog.density = (storm ? 0.00126 : 0.00089) + inside * (storm ? 0.0061 : 0.00466)
    bloom.strength = 0.24 / Math.max(1, power)
    emission.color.setScalar(0.56 * power + 0.34)
    mushroom.caps.forEach((m) => (m.emissiveIntensity = 1.75 * power))
    mushroom.spots.material.opacity = 0.19 * power
    rotors.forEach((rotor, i) => (rotor.rotation.y = life * (i % 2 ? 0.34 : -0.26)))
    cliffs.forEach(({ group, flowers, y, index }) => {
      group.position.y = y + 0.32 * Math.sin(life * 0.7 + index)
      flowers.rotation.z = 0.09 * Math.sin(life * 1.6 + index)
    })
    waterfall(life, camera.position)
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
    wave.scale.setScalar(106 * (1 - pulse))
    wave.material.opacity = pulse
    flash.intensity = Math.max(0, 1 - age) * (42 + 18 * Math.sin(age * 32))
    const jet = 0.57 + Math.pow(0.5 + 0.5 * Math.sin(life * 1.9), 5) * 6.72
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
          pool.x + 3 * c * u * Math.sin(theta),
          0.24 + u * jet,
          pool.z + 3 * c * u * Math.cos(theta),
        )
      }
      if (i < 330) {
        const h = (life * 0.35 + b) % 1,
          r = c * (0.81 + h * 2.54)
        spores.positions.setXYZ(
          i,
          pool.x + r * Math.cos(theta),
          0.24 + jet * h,
          pool.z + r * Math.sin(theta),
        )
      } else if (i < 630) {
        const [x, z, y, r] = islands[i % islands.length]
        spores.positions.setXYZ(
          i,
          x + c * 0.36 * r * Math.sin(theta),
          0.68 + ((life * 0.3 + b) % 1) * (y - 1),
          z + c * 0.36 * r * Math.cos(theta),
        )
      } else if (i < 1300) {
        spores.positions.setXYZ(
          i,
          94 * b * Math.cos(theta),
          0.54 + ((life * 0.079 + c) % 1) * 21.1,
          94 * b * Math.sin(theta),
        )
      }
      if (i < 1320 && drift.points.visible) {
        const r = storm ? 112 + b * 61 : 99.3 * Math.sqrt(b)
        const h = storm
          ? 0.2 + c * 88 + Math.sin(a * 34 + t * 3)
          : ((c + 1 - ((life * 0.124) % 1)) % 1) * 84 * Math.sqrt(1 - (r * r) / 11236)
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
          r = 85 + 38 * f + Math.sin(j * 7) * 2.1
        const angle = a + f * (i < 3 ? 0.54 : -0.57) + 0.023 * Math.sin(45 * j + Math.floor(t * 13))
        positions.setXYZ(
          j,
          r * Math.sin(angle),
          56.4 + Math.sin(j * 36 + t) * 1.94 + f * (i < 3 ? 21 : -39),
          r * Math.cos(angle),
        )
      }
      positions.needsUpdate = true
    })
    detail(camera.position)
    renderer.info.reset()
    composer.render()
    canvas.dataset.calls = String(renderer.info.render.calls)
    canvas.dataset.triangles = String(renderer.info.render.triangles)
  }
  // 图鉴定位使用实际的动态坐标，在视野内选取最靠近中心的同类个体
  function locate(id: number) {
    const island = cliffs[0]
    const points = [
      [mushroom.mark],
      swim.rays.map((ray) => ray.p),
      [V(30, 9, 22)],
      [pool.clone().setY(0.22)],
      [island.group.position.clone().add(V(0, -4))],
      island.puffs.map((p) => p.clone().applyMatrix4(island.flowers.matrixWorld)),
      [V(0, 35, 4)],
      [V(0, 56.4, 84.8)],
    ][id]
    const score = (p: T.Vector3) => {
      const q = p.clone().project(camera)
      return (q.z > 1 || q.z < -1 ? 100 : 0) + Math.abs(q.x) + Math.abs(q.y)
    }
    return points.reduce((best, p) => (score(p) < score(best) ? p : best)).clone()
  }
  return { camera, draw, cast, scan, locate }
}
