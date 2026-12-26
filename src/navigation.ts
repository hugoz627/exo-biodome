import { PerspectiveCamera, Vector2, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { V, clamp, constrain, frame, home, lerp, smoothstep, views } from './model'

export type Mode = 'orbit' | 'walk' | 'tour'
type Flight = { start: Vector3; aim: Vector3; end: Vector3; target: Vector3; fov: number; time: number }
const forward = V()
export class Navigation {
  mode: Mode = 'orbit'
  zone = -1
  stick = new Vector2()
  controls: OrbitControls
  flight?: Flight
  private drag?: { x: number; y: number; id: number }
  private keys = new Set<string>()
  private elapsed = 0
  private yaw = 0
  private pitch = 0
  private pristine = true
  private get vertical() {
    return 1 - smoothstep(this.camera.aspect, 0.5, 1.41)
  }
  private get panorama() {
    const distance = Math.max(
      51,
      (42 / (this.camera.aspect * Math.tan((this.fov(-1) * Math.PI) / 360))) * 0.5,
    )
    return [V(0, 10.8 + (distance - 51) * 0.1, distance), home[1]]
  }
  private fov(zone: number) {
    return zone < 0 ? 37 + this.vertical * 17 : 58 + this.vertical * 19
  }

  constructor(
    public camera: PerspectiveCamera,
    private canvas: HTMLCanvasElement,
  ) {
    const controls = (this.controls = new OrbitControls(camera, canvas))
    controls.enableDamping = true
    controls.dampingFactor = 0.093
    controls.minDistance = 2
    controls.maxDistance = 148
    controls.maxPolarAngle = Math.PI * 0.67
    controls.zoomSpeed = 1.2
    controls.addEventListener('start', () => {
      this.pristine = false
      this.flight = undefined
    })
    this.reset(true)
    addEventListener('resize', () => {
      if (this.mode === 'orbit' && this.pristine) this.reset(true)
    })
    const manual = () => {
      if (this.mode === 'tour') this.stopTour()
      this.pristine = false
      this.flight = undefined
    }
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        manual()
        if (this.mode === 'walk') {
          this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
          canvas.setPointerCapture(e.pointerId)
        }
      },
      true,
    )
    canvas.addEventListener('wheel', manual, { capture: true, passive: true })
    canvas.addEventListener('pointermove', (e) => {
      if (this.mode !== 'walk') return
      if (this.drag?.id === e.pointerId) {
        this.turn(e.clientX - this.drag.x, e.clientY - this.drag.y)
        this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
      } else if (document.pointerLockElement === canvas) this.turn(e.movementX, e.movementY)
    })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      canvas.addEventListener(event, () => {
        this.drag = undefined
      })
    addEventListener('keydown', (e) => {
      if (this.mode === 'tour') {
        this.stopTour()
        // 避免空格或回车在松开时再次激活仍有焦点的导览按钮
        if (e.code === 'Space' || e.code === 'Enter') e.preventDefault()
        return
      }
      if (this.mode !== 'walk' || e.target instanceof HTMLInputElement) return
      if (/^Key[WASD]$|^Arrow/.test(e.code)) {
        e.preventDefault()
        this.keys.add(e.code)
      }
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => {
      this.keys.clear()
      this.stick.set(0, 0)
      this.drag = undefined
    })
  }
  private turn(dx: number, dy: number) {
    this.yaw -= dx * 0.0043
    this.pitch = clamp(this.pitch - dy * 0.0043, -1.42, 1.42)
  }
  private switchTo(mode: Mode) {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.mode = mode
    this.controls.enabled = mode === 'orbit'
    this.flight = undefined
    this.drag = undefined
    this.keys.clear()
    this.stick.set(0, 0)
    this.pristine = false
    // 清除上一次拖拽残留的惯性
    if (mode === 'orbit') {
      this.controls.enableDamping = false
      this.controls.update()
      this.controls.enableDamping = true
    }
  }
  private setFov(degrees: number) {
    if (degrees === this.camera.fov) return
    this.camera.fov = degrees
    this.camera.updateProjectionMatrix()
  }
  private pose(eye: Vector3, aim: Vector3) {
    this.camera.position.copy(eye)
    this.controls.target.copy(aim)
    this.camera.lookAt(aim)
  }
  private fly(zone: number, [end, target]: Vector3[]) {
    this.switchTo('orbit')
    this.zone = zone
    this.flight = {
      start: this.camera.position.clone(),
      aim: this.controls.target.clone(),
      end,
      target,
      fov: this.camera.fov,
      time: 0,
    }
  }
  reset(instant = false) {
    if (instant) {
      this.flight = undefined
      this.setFov(this.fov(-1))
      this.pose(this.panorama[0], this.panorama[1])
    } else this.fly(-1, this.panorama)
    this.pristine = true
  }
  focus(index: number) {
    this.fly(index, views[index])
  }
  tour() {
    this.switchTo('tour')
    this.elapsed = 0
    this.update(0)
  }
  private stopTour() {
    this.switchTo('orbit')
  }
  walk() {
    this.switchTo('walk')
    this.camera.position.copy(constrain(V(-0.33, 0, 11.94)))
    this.pitch = 0.22
    this.yaw = 0.76
    this.setFov(70 + this.vertical * 9)
    this.update(0)
  }
  update(dt: number) {
    if (this.mode === 'tour') {
      this.elapsed += dt
      const { eye, aim, zone } = frame(this.elapsed)
      this.zone = zone
      const far = smoothstep(eye.length(), 13, 47)
      eye.z += (this.panorama[0].z - 51) * far
      this.setFov(lerp(this.fov(0), this.fov(-1), far))
      this.pose(eye, aim)
    } else if (this.mode === 'walk') {
      const key = (letter: string, arrow: string) =>
        +(this.keys.has('Key' + letter) || this.keys.has('Arrow' + arrow))
      const input = this.stick
        .clone()
        .add(new Vector2(key('D', 'Right') - key('A', 'Left'), key('S', 'Down') - key('W', 'Up')))
        .clampLength(0, 1)
      const step = V(input.x, 0, input.y)
        .applyAxisAngle(V(0, 1), this.yaw)
        .multiplyScalar(dt * 4.9)
      const pos = this.camera.position
      const height = pos.y
      // 分步求碰撞，沿切线滑动并平滑台阶高度
      const n = Math.ceil(step.length() / 0.09) || 1
      for (let i = 0; i < n; i++) constrain(pos.addScaledVector(step, 1 / n))
      pos.y = lerp(height, pos.y, 1 - Math.exp(-dt * 16))
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
      this.controls.target.copy(pos).addScaledVector(this.camera.getWorldDirection(forward), 5)
      this.zone = pos.length() < 5 ? 3 : pos.x < 0 ? 0 : pos.z > 0 ? 1 : 2
    } else if (this.flight) {
      const f = this.flight
      const k = smoothstep((f.time += dt), 0, 1.42)
      this.pose(f.start.clone().lerp(f.end, k), f.aim.clone().lerp(f.target, k))
      this.setFov(lerp(f.fov, this.fov(this.zone), k))
      if (k === 1) this.flight = undefined
    } else {
      this.controls.update()
      this.controls.target.clamp(V(-18, 0, -18), V(18, 14, 18))
      this.camera.position.y = Math.max(1.56, this.camera.position.y)
    }
  }
}
