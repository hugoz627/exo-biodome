import { maps, weathered } from './materials'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { TAU, V, randomStream } from './model'

export const rand = randomStream(826)
export const range = (a: number, b: number) => a + rand() * (b - a)
export const polar = (r: number, y: number, a: number) => V(r * Math.sin(a), y, r * Math.cos(a))
export const color = (c: T.ColorRepresentation, gain = 1) => new T.Color(c).multiplyScalar(gain)
export const ice = color(0x53faff, 2.1),
  gold = color(0xff923b, 2.46),
  pink = color(0xff58d8, 1.88)
export const metal = weathered(
  new T.MeshStandardMaterial({
    ...maps('alloy'),
    normalScale: new T.Vector2(0.37, 0.37),
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.58,
    metalness: 0.66,
  }),
)
export const stone = weathered(
  new T.MeshStandardMaterial({ ...maps('stone'), vertexColors: true, side: T.DoubleSide, roughness: 1 }),
)
export const emission = weathered(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
export const glass = weathered(
  new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.13,
    clearcoat: 0.84,
    ior: 1.51,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    opacity: 0.44,
  }),
)
glass.forceSinglePass = true
export const moss = weathered(
  new T.MeshStandardMaterial({ ...maps('moss'), side: T.DoubleSide, vertexColors: true }),
)
type Paint = T.ColorRepresentation | ((i: number) => T.Color)
export type Picker = (mesh: T.Object3D, id: number) => void

// 远景仅替换索引，位置、颜色、法线、UV 和材质仍然共享
const coarse = new WeakMap<T.BufferGeometry, T.BufferAttribute>()
function simplify(g: T.BufferGeometry, u: number, v: number, reverse = false) {
  const indices: number[] = []
  const du = u >= 12 && u < 200 ? 2 : 1,
    dv = 2
  for (let j = 0; j < v; j += dv)
    for (let i = 0; i < u; i += du) {
      const a = j * (u + 1) + i,
        b = a + Math.min(u - i, du)
      const c = a + Math.min(v - j, dv) * (u + 1),
        d = c + b - a
      if (reverse) indices.push(b, a, d, a, c, d)
      else indices.push(a, b, c, b, d, c)
    }
  coarse.set(g, new T.Uint32BufferAttribute(indices, 1))
}
export function combine(parts: T.BufferGeometry[]) {
  const merged = mergeGeometries(parts)
  if (!parts.some((g) => coarse.has(g))) return merged
  const reduced = new Uint32Array(parts.reduce((n, g) => n + (coarse.get(g) ?? g.index!).count, 0))
  let offset = 0,
    k = 0
  for (const g of parts) {
    const index = coarse.get(g) ?? g.index!
    for (let i = 0; i < index.count; i++) reduced[k++] = offset + index.getX(i)
    offset += g.attributes.position.count
  }
  coarse.set(merged, new T.BufferAttribute(reduced, 1))
  return merged
}
export function detailController(scene: T.Scene) {
  const updates: ((eye: T.Vector3) => void)[] = []
  scene.updateMatrixWorld()
  scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const g = mesh.geometry,
      far = coarse.get(g),
      near = g.index
    if (!far) return
    const bounds = mesh instanceof T.InstancedMesh ? mesh : g
    bounds.computeBoundingSphere()
    const { center, radius } = bounds.boundingSphere.clone().applyMatrix4(mesh.matrixWorld)
    updates.push((eye) => {
      const distance = eye.distanceTo(center) - radius
      if (distance > 97) g.setIndex(far)
      if (distance < 85) g.setIndex(near)
    })
  })
  return (eye: T.Vector3) => updates.forEach((update) => update(eye))
}

// 各行首尾相连，按列生成曲面
export function surface(
  u: number,
  v: number,
  point: (a: number, t: number, i: number, j: number) => T.Vector3,
  adaptive = true,
) {
  const count = (u + 1) * (v + 1)
  const verts = new Float32Array(count * 3),
    uv = new Float32Array(count * 2)
  const indices: number[] = []
  for (let j = 0; j <= v; j++)
    for (let i = 0; i <= u; i++) {
      const k = j * (u + 1) + i
      point(((i % u) * TAU) / u, j / v, i % u, j).toArray(verts, k * 3)
      uv[k * 2] = i / u
      uv[k * 2 + 1] = j / v
      if (j < v && i < u) indices.push(k, k + 1, k + u + 1, k + 1, k + u + 2, k + u + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(verts, 3))
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normals = g.attributes.normal
  for (let j = 0; j <= v; j++) {
    const first = j * (u + 1),
      last = first + u
    const avg = V()
      .fromBufferAttribute(normals, first)
      .add(V().fromBufferAttribute(normals, last))
      .normalize()
    for (const k of [first, last]) normals.setXYZ(k, avg.x, avg.y, avg.z)
  }
  if (adaptive && u <= 288 && v >= 6 && v <= 56) simplify(g, u, v)
  return g
}
export function project(g: T.BufferGeometry, span: number, vertical = false) {
  const { position: p, uv } = g.attributes
  for (let i = 0; i < p.count; i++)
    uv.setXY(
      i,
      (p.getX(i) + p.getY(i) * 0.32) / span,
      (vertical ? p.getY(i) + 0.14 * p.getZ(i) : p.getZ(i) + 0.58 * p.getY(i)) / span,
    )
  return g
}
export function instance(
  parent: T.Object3D,
  g: T.BufferGeometry,
  m: T.Material,
  count: number,
  spawn: (obj: T.Object3D, i: number) => T.Color,
) {
  const mesh = new T.InstancedMesh(g, m, count),
    temp = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const tint = spawn(temp, i)
    temp.updateMatrix()
    mesh.setMatrixAt(i, temp.matrix)
    mesh.setColorAt(i, tint)
  }
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
// 三维噪声在同一点连续采样，保留圆周接缝处的风化纹理
export function erosion(x: number, y: number, z: number) {
  return (
    0.43 * Math.sin(x * 1.7 + Math.cos(z * 1.75) + y) +
    0.28 * Math.cos(z * 2.45 - x * 0.92 + y * 1.9) +
    0.18 * Math.sin(4.3 * x - 4.8 * y + z * 3.1) +
    0.11 * Math.cos(9 * z + y * 8 + x * 6)
  )
}
export function boulder(n = 18, seed = 0) {
  return surface(n, Math.ceil(n * 0.65), (a, t) => {
    const p = polar(Math.sin(t * Math.PI), -Math.cos(t * Math.PI), a)
    const f = erosion(p.x + seed, p.y * 1.65, p.z)
    p.multiplyScalar(1 + f * 0.27)
    p.y = Math.tanh(p.y * 1.38)
    return p
  })
}

// 按材质合并静态物体，避免草叶、铆钉和菌褶逐个提交绘制
export class Batch {
  parts = new Map<T.Material, T.BufferGeometry[]>()
  add(g: T.BufferGeometry, paint: Paint, mat: T.Material = metal) {
    const count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    const get = typeof paint === 'function' ? paint : color(paint)
    for (let i = 0; i < count; i++) (get instanceof T.Color ? get : get(i)).toArray(colors, i * 3)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2), 2))
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i))
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat)!.push(g)
    return g
  }
  box(p: T.Vector3, w: number, h: number, d: number, c: Paint, a = 0, mat: T.Material = metal) {
    this.add(new T.BoxGeometry(w, h, d).rotateY(a).translate(...p.toArray()), c, mat)
  }
  ball(p: T.Vector3, r: number, c: Paint, mat: T.Material = emission, stretch = 1) {
    const u = r > 0.13 ? 18 : 10,
      v = r > 0.13 ? 12 : 6
    const sphere = new T.SphereGeometry(r, u, v).scale(1, stretch, 1).translate(...p.toArray())
    simplify(sphere, u, v, true)
    this.add(sphere, c, mat)
  }
  ring(p: T.Vector3, r: number, w: number, c: Paint, mat: T.Material = emission, tilt = 0, n = 80) {
    this.add(new T.TorusGeometry(r, w, 9, n).rotateX(Math.PI / 2 + tilt).translate(...p.toArray()), c, mat)
  }
  pipe(points: T.Vector3[], r: number, c: Paint, mat: T.Material = metal, n = 12, sides = 6) {
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points), n, r, sides), c, mat)
  }
  build(parent: T.Object3D, id?: number, pick?: Picker) {
    for (const [mat, parts] of this.parts) {
      const mesh = new T.Mesh(combine(parts), mat)
      mesh.castShadow = mesh.receiveShadow = mat instanceof T.MeshStandardMaterial && !mat.transparent
      parent.add(mesh)
      if (id !== undefined) pick?.(mesh, id)
    }
    this.parts.clear()
  }
}

export function glowMap(soft: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [p, a] of soft
    ? [
        [0, 1],
        [0.12, 0.64],
        [0.35, 0.21],
        [0.73, 0.045],
        [1, 0],
      ]
    : [
        [0, 1],
        [0.24, 1],
        [0.48, 0.47],
        [1, 0],
      ])
    grad.addColorStop(p, `rgba(255,255,255,${a})`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(canvas)
}
export function particles(
  parent: T.Object3D,
  count: number,
  size: number,
  tint: T.ColorRepresentation,
  soft = false,
) {
  const buffer = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3)
  buffer.setAttribute('position', positions)
  const material = new T.PointsMaterial({
    map: glowMap(soft),
    transparent: true,
    opacity: 1,
    blending: T.AdditiveBlending,
    size,
    depthWrite: false,
    color: tint,
  })
  const points = new T.Points(buffer, material)
  points.frustumCulled = false
  parent.add(points)
  return { points, material, positions }
}
