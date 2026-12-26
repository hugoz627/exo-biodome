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
export const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.58,
  metalness: 0.32,
})
export const stone = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
export const emission = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
export const glass = new T.MeshBasicMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.58,
  depthWrite: false,
  blending: T.AdditiveBlending,
})
type Paint = T.ColorRepresentation | ((i: number) => T.Color)
export type Picker = (mesh: T.Object3D, id: number) => void

// 各行首尾相连，按列生成曲面
export function surface(
  u: number,
  v: number,
  point: (a: number, t: number, i: number, j: number) => T.Vector3,
) {
  const verts: number[] = [],
    indices: number[] = []
  for (let j = 0; j <= v; j++)
    for (let i = 0; i < u; i++) {
      verts.push(...point((i * TAU) / u, j / v, i, j).toArray())
      const k = j * u + i,
        l = j * u + ((i + 1) % u)
      if (j < v) indices.push(k, l, k + u, l, l + u, k + u)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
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
    g.deleteAttribute('uv')
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i))
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat)!.push(g)
    return g
  }
  box(p: T.Vector3, w: number, h: number, d: number, c: Paint, a = 0, mat: T.Material = metal) {
    this.add(new T.BoxGeometry(w, h, d).rotateY(a).translate(...p.toArray()), c, mat)
  }
  ball(p: T.Vector3, r: number, c: Paint, mat: T.Material = emission, stretch = 1) {
    this.add(new T.IcosahedronGeometry(r, 0).scale(1, stretch, 1).translate(...p.toArray()), c, mat)
  }
  drum(p: T.Vector3, r: number, h: number, c: Paint, mat: T.Material = metal, base = r, n = 48) {
    this.add(new T.CylinderGeometry(r, base, h, n).translate(...p.toArray()), c, mat)
  }
  ring(p: T.Vector3, r: number, w: number, c: Paint, mat: T.Material = emission, tilt = 0, n = 80) {
    this.add(
      new T.TorusGeometry(r, w, 6, n).rotateX(Math.PI / 2 + tilt).translate(...p.toArray()),
      c,
      mat,
    )
  }
  pipe(points: T.Vector3[], r: number, c: Paint, mat: T.Material = metal, n = 12, sides = 6) {
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points), n, r, sides).translate(0, 0, 0), c, mat)
  }
  build(parent: T.Object3D, id?: number, pick?: Picker) {
    for (const [mat, parts] of this.parts) {
      const mesh = new T.Mesh(mergeGeometries(parts), mat)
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
