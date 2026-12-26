import { expect, it } from 'vitest'
import { maps, sobel } from './materials'

it('Sobel 对平面返回向上法线，对周期边界两侧给出相反的斜率', () => {
  const h = new Float32Array(25)
  expect(Array.from(sobel(h, 5, 1).slice(0, 4))).toEqual([128, 128, 255, 255])
  for (let j = 0; j < 5; j++) h[j * 5] = 1
  const g = sobel(h, 5, 1)
  expect(g[4]).toBeGreaterThan(128)
  expect(g[16]).toBeLessThan(128)
  expect(g[5]).toBe(128)
})
it('菌盖生物光斑和凹凸法线共享贴图缓存，粗糙度和遮蔽复用不同通道', () => {
  const cap = maps('mantle')
  expect(cap.map.image.width).toBe(512)
  expect(cap.normalMap.image.height).toBe(512)
  expect(cap.aoMap).toBe(cap.roughnessMap)
  expect(cap.emissiveMap).toBeDefined()
  expect(cap).toBe(maps('mantle'))
})

it('远景减面不复制顶点，靠近后恢复细节且合批索引不越界', async () => {
  const { Scene, Mesh } = await import('three')
  const { boulder, combine, detailController } = await import('./geometry')
  const scene = new Scene()
  const rocks = combine([boulder(21), boulder(16).translate(3, 0, 0)])
  scene.add(new Mesh(rocks))
  const update = detailController(scene),
    full = rocks.index!,
    vertices = rocks.attributes.position
  const { V } = await import('./model')
  update(V(280, 56, 0))
  expect(rocks.attributes.position).toBe(vertices)
  expect(rocks.index!.count).toBeLessThan(full.count / 2)
  expect(Math.max(...rocks.index!.array)).toBeLessThan(vertices.count)
  update(V(10))
  expect(rocks.index).toBe(full)
})
