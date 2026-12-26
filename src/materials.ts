import * as T from 'three'
import { TAU, clamp, randomStream, smoothstep } from './model'

const size = 512
const seed = randomStream(76839)
const table = Float32Array.from({ length: 256 * 256 }, seed)
function noise(x: number, y: number, w: number, h = w) {
  const i = Math.floor((x *= w)),
    j = Math.floor((y *= h))
  x -= i
  y -= j
  x = x * x * (3 - 2 * x)
  y = y * y * (3 - 2 * y)
  const a = i & (w - 1),
    b = (i + 1) & (w - 1),
    c = (j & (h - 1)) * 256,
    d = ((j + 1) & (h - 1)) * 256
  return (
    (table[a + c] * (1 - x) + table[b + c] * x) * (1 - y) + (table[a + d] * (1 - x) + table[b + d] * x) * y
  )
}
function texture(data: Uint8Array) {
  const t = new T.DataTexture(data, size, size)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
export function sobel(heights: Float32Array, n: number, strength: number) {
  const normal = new Uint8Array(n * n * 4)
  const at = (x: number, y: number) => heights[((y + n) % n) * n + ((x + n) % n)]
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const tl = at(x - 1, y + 1),
        tr = at(x + 1, y + 1),
        bl = at(x - 1, y - 1),
        br = at(x + 1, y - 1)
      const u = (tl + 2 * at(x - 1, y) + bl - tr - 2 * at(x + 1, y) - br) * strength
      const v = (bl + 2 * at(x, y - 1) + br - tl - 2 * at(x, y + 1) - tr) * strength
      const s = 127 / Math.hypot(u, v, 1),
        k = (y * n + x) * 4
      normal[k] = 128 + u * s
      normal[k + 1] = 128 + v * s
      normal[k + 2] = 128 + s
      normal[k + 3] = 255
    }
  return normal
}
type Kind = 'stone' | 'sand' | 'bark' | 'mantle' | 'alloy' | 'wave' | 'moss'
const cache = new Map<Kind, ReturnType<typeof bake>>()
export function maps(kind: Kind) {
  if (!cache.has(kind)) cache.set(kind, bake(kind))
  return cache.get(kind)!
}
// 周期噪声在贴图边界循环。红、绿通道分别存放环境遮蔽和粗糙度
function bake(kind: Kind) {
  const heights = new Float32Array(size * size),
    albedo = new Uint8Array(size * size * 4),
    orm = albedo.slice(),
    glow = albedo.slice()
  for (let k = 0; k < heights.length; k++) {
    const u = (k % size) / size,
      v = Math.floor(k / size) / size
    const a = noise(u, v, 4),
      b = noise(u, v, 16),
      c = noise(u, v, 64),
      d = noise(u, v, 256)
    const f = a * 0.41 + b * 0.29 + c * 0.19 + d * 0.11
    let h = f,
      spot = 0,
      rough = 0.45 + 0.52 * b
    if (kind === 'stone') {
      const y = v + 0.036 * a + 0.011 * b
      const vein = noise(u, y, 4, 64)
      h = 0.67 * f + 0.26 * vein + 0.07 * noise(u, y, 16, 256)
    } else if (kind === 'sand') {
      h = 0.88 * f + 0.063 * Math.sin(TAU * (v * 11 + a * 1.3 + b * 0.32)) + 0.13 * d
    } else if (kind === 'bark') {
      h = 0.4 * f + 0.46 * noise(u + 0.02 * a, v, 64, 4) + 0.14 * noise(u + 0.008 * a, v, 256, 8)
    } else if (kind === 'mantle') {
      const x = u * 13,
        y = v * 13,
        i = Math.floor(x),
        j = Math.floor(y)
      const dx = x - i - 0.27 - 0.46 * table[i + j * 256],
        dy = y - j - 0.27 - 0.46 * table[i + 20 + j * 256]
      const r = Math.hypot(dx, dy) * (0.9 + 2 * table[i + 50 + j * 256])
      spot = 1 - smoothstep(r, 0.108, 0.206)
      h = 0.7 * f + 0.19 * spot + 0.11 * noise(u, v, 128, 8)
      rough = 0.46 + 0.42 * c
    } else if (kind === 'alloy') {
      const seam = Math.min(u % 0.25, v % 0.5) < 0.004
      h = seam ? 0.12 : 0.61 + 0.12 * noise(u, v, 4, 256) + 0.062 * d
      rough = 0.54 + 0.29 * f
    } else if (kind === 'wave') h = 0.57 * noise(u, v, 16, 32) + 0.3 * noise(u, v, 32, 64) + 0.13 * c
    else h = 0.31 * b + 0.44 * c + 0.25 * d
    heights[k] = h
    const value = clamp(101 + h * 178 + 19 * (d - 0.5), 30, 255)
    const ao = clamp(0.52 + 0.78 * h, 0, 1)
    const off = k * 4
    albedo[off] = albedo[off + 1] = albedo[off + 2] = value
    orm[off] = ao * 255
    orm[off + 1] = rough * 255
    glow[off] = glow[off + 1] = glow[off + 2] = Math.round(spot * 255)
    albedo[off + 3] = orm[off + 3] = glow[off + 3] = 255
  }
  const map = texture(albedo),
    packed = texture(orm)
  map.colorSpace = T.SRGBColorSpace
  return {
    map,
    normalMap: texture(sobel(heights, size, kind === 'wave' ? 1.2 : 0.92)),
    aoMap: packed,
    roughnessMap: packed,
    ...(kind === 'mantle' ? { emissiveMap: texture(glow) } : {}),
  }
}
export const lifeTime = { value: 0 }
export function weathered<M extends T.Material>(mat: M, motion: 'wind' | 'swim' | 'still' = 'still') {
  mat.customProgramCacheKey = () => motion
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.bioTime = lifeTime
    // 沿视线取海拔样本，近地层雾最浓，增加远景荒原的散射
    shader.vertexShader =
      'uniform float bioTime;\n' +
      shader.vertexShader.replace(
        '#include <fog_vertex>',
        `
      #ifdef USE_FOG
        vec3 scenePos=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
        float altitude=max(0.,scenePos.y);
        float air = exp(-.026*altitude);
        vFogDepth=length(mvPosition.xyz)*(.59+.53*air+.61*smoothstep(190.,680.,length(scenePos.xz)));
      #endif`,
      )
    if (motion !== 'still')
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float phase=bioTime*1.9+float(gl_InstanceID)*2.37;
      ${
        motion === 'wind'
          ? `
        transformed.x+=.086*sin(phase+position.y)*max(position.y,0.);
        transformed.z+=.063*cos(phase*.94)*max(position.y,0.);
      `
          : `
        transformed.y+=pow(abs(position.x)*.32,1.6)*sin(phase-abs(position.x)*.81+position.z*.42)*1.31;
        transformed.x+=smoothstep(1.,5.,-position.z)*sin(phase+position.z)*.84;
      `
      }`,
      )
  }
  return mat
}
// 高动态双星、地平线与穹顶内的条状补光共同形成反射环境
export function environment(renderer: T.WebGLRenderer, scene: T.Scene) {
  const data = new Uint16Array(512 * 256 * 4)
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 512; i++) {
      const lon = (i / 512 - 0.5) * TAU,
        lat = (j / 256 - 0.5) * Math.PI
      const horizon = Math.exp(-Math.abs(lat) * 8),
        sky = Math.max(0, Math.sin(lat))
      const blue = 3.2 * Math.exp(-116 * (lat - 0.39) ** 2) * Math.max(0, Math.cos(4 * lon)) ** 10
      const sun =
        48 * Math.exp(-350 * ((lon + 1.08) ** 2 + (lat - 0.68) ** 2)) +
        18 * Math.exp(-260 * ((lon - 2.34) ** 2 + (lat - 0.4) ** 2))
      const values = [
        0.09 + sky * 0.31 + horizon * 0.7 + sun + blue * 0.21,
        0.11 + sky * 0.61 + horizon * 0.47 + sun * 0.83 + blue * 0.82,
        0.18 + sky + horizon * 0.45 + sun * 0.58 + blue,
        1,
      ]
      for (let k = 0; k < 4; k++) data[(j * 512 + i) * 4 + k] = T.DataUtils.toHalfFloat(values[k])
    }
  const sky = new T.DataTexture(data, 512, 256, T.RGBAFormat, T.HalfFloatType)
  sky.mapping = T.EquirectangularReflectionMapping
  sky.magFilter = sky.minFilter = T.LinearFilter
  sky.needsUpdate = true
  const generator = new T.PMREMGenerator(renderer)
  scene.environment = generator.fromEquirectangular(sky).texture
  generator.dispose()
  return sky
}
