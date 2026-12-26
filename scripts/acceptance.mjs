import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const dir = process.env.SCREEN_DIR ?? 'docs/screens'
await mkdir(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', strictPort: true } })
const base = server.resolvedUrls.local[0]
const settings = process.env.CHROME_BIN
  ? { executablePath: process.env.CHROME_BIN }
  : existsSync('/Applications/Google Chrome.app')
    ? { channel: 'chrome' }
    : {}
const errors = [],
  exceptions = [],
  external = []
const results = []
const zones = ['荧光巨菌林海', '晶簇灵泉湖', '磁浮岩峰峡谷', '中央生态核塔']

// 在同一个绘制帧读回默认帧缓冲，避开浏览器合成后自动清空的时机
async function sample(page) {
  const m = await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas'),
            gl = canvas.getContext('webgl2')
          const w = gl.drawingBufferWidth,
            h = gl.drawingBufferHeight
          const data = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data)
          let n = 0,
            total = 0,
            sq = 0,
            lit = 0,
            red = 0,
            cyan = 0
          const palette = new Set()
          for (let y = 0; y < h; y += 7)
            for (let x = 0; x < w; x += 7) {
              const i = 4 * (x + y * w),
                r = data[i],
                g = data[i + 1],
                b = data[i + 2]
              const lum = r * 0.2126 + g * 0.7152 + b * 0.0722
              n++
              total += lum
              sq += lum * lum
              if (lum > 12) lit++
              if (r > g * 1.5 && r > b * 1.45 && r > 95) red++
              if (g > 190 && b > 210 && r < 175) cyan++
              palette.add(((r >> 4) << 8) + ((g >> 4) << 4) + (b >> 4))
            }
          const mean = total / n
          resolve({
            size: w + 'x' + h,
            samples: n,
            mean: +mean.toFixed(2),
            sd: +Math.sqrt(sq / n - mean * mean).toFixed(2),
            colors: palette.size,
            lit: +(lit / n).toFixed(3),
            red,
            cyan,
            gl: gl.getError(),
          })
        }),
      ),
  )
  assert(
    m.mean > 25 && m.mean < 225 && m.sd > 24 && m.colors > 150 && m.lit > 0.55,
    'Canvas contrast: ' + JSON.stringify(m),
  )
  assert.equal(m.gl, 0)
  return m
}

// 检查可见面板、按钮和状态条的边界及相互遮挡
async function layout(page) {
  const issues = await page.evaluate(() => {
    const selector = '.brand,.meters,#tools,#panel,#help,#modes,#zones,#caption,#stick,#boost'
    const visible = (e) => e.getClientRects().length
    const groups = [...document.querySelectorAll(selector)].filter(visible)
    const issues = []
    for (const e of [...groups, ...document.querySelectorAll('button,input')].filter(visible)) {
      const a = e.getBoundingClientRect()
      if (
        a.x < -0.1 ||
        a.y < -0.1 ||
        a.right > innerWidth + 0.1 ||
        a.bottom > innerHeight + 0.1 ||
        e.scrollWidth > e.clientWidth + 2
      )
        issues.push('Overflow ' + (e.id || e.className))
    }
    groups.forEach((e, i) => {
      const a = e.getBoundingClientRect()
      for (const other of groups.slice(i + 1)) {
        const b = other.getBoundingClientRect()
        if (a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y)
          issues.push('Overlap ' + e.id + ' ' + other.id)
      }
    })
    return issues
  })
  assert.deepEqual(issues, [])
}

async function run(browser, mobile = false, software = false) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'zh-CN',
  })
  page.setDefaultTimeout(software ? 90000 : 30000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => exceptions.push(e.message))
  const local = (url) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname)
  page.on('request', (req) => {
    if (!local(req.url())) external.push(req.url())
  })
  page.on('websocket', (ws) => {
    if (!local(ws.url())) external.push(ws.url())
  })
  await page.route('**/*', (route) => (local(route.request().url()) ? route.continue() : route.abort()))
  const click = async (selector) => (mobile ? page.tap(selector) : page.click(selector))
  const text = (id) => page.locator('#' + id).textContent()
  const shot = async (name) => {
    await layout(page)
    // 使用页面实拍，保留叠加的 HUD
    await page.screenshot({ path: dir + '/' + name + '.png' })
  }
  const camera = () => page.locator('#world').getAttribute('data-camera')
  const mode = async (m) => page.waitForSelector('canvas[data-mode="' + m + '"]')
  const settle = async () =>
    page.waitForFunction(() => document.querySelector('canvas').dataset.busy === 'false')
  // 只记录浏览器创建的真实音频上下文，不替换音频节点或自动播放策略
  await page.addInitScript(() => {
    const Original = window.AudioContext
    window.AudioContext = class extends Original {
      constructor(...args) {
        super(...args)
        window.audioContextForCheck = this
      }
    }
  })
  await page.goto(base)
  await mode('orbit')
  const gpu = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  })
  const row = { viewport, gpu, night: await sample(page) }
  row.render = await page.evaluate(() => {
    const { calls, triangles } = document.querySelector('canvas').dataset
    return { calls: +calls, triangles: +triangles }
  })
  assert(row.render.calls < 230 && row.render.triangles > 1000000)
  if (!software) {
    row.frames = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const start = performance.now()
          let frames = 0
          const tick = () => {
            const dt = performance.now() - start
            if (dt >= 1100) resolve(+((frames * 1000) / dt).toFixed(1))
            else {
              frames++
              requestAnimationFrame(tick)
            }
          }
          requestAnimationFrame(tick)
        }),
    )
  }
  results.push(row)
  console.log('Initial render', JSON.stringify(row))
  assert.equal(await text('phase'), '荧光极夜')
  if (software) {
    assert.match(gpu, /SwiftShader/)
    await click('#tune')
    await click('#weather button:nth-child(2)')
    await click('#close')
    row.storm = await sample(page)
    assert(row.storm.red > row.night.red + 100)
    await page.close()
    return
  }
  assert(await page.evaluate(() => !window.audioContextForCheck))
  const home = await camera()
  await shot(mobile ? '08-mobile' : '01-night')
  if (!mobile) {
    await page.mouse.move(610, 351)
    await page.mouse.wheel(0, -6000)
    await page.waitForFunction(
      () => Number(document.querySelector('canvas').dataset.camera.split(',')[2]) <= 10.1,
    )
    row.zoom = await camera()
    await click('#reset')
    await page.waitForFunction((p) => document.querySelector('canvas').dataset.camera === p, home)
    await settle()
  }
  await click('#tune')
  await layout(page)
  assert.equal(await page.isVisible('#settings'), true)
  await page.waitForFunction(() => window.audioContextForCheck?.state === 'running')
  await click('#presets button:first-child')
  assert.equal(await text('phase'), '黎明微光')
  if (!mobile) {
    await page.locator('#hour').press('ArrowRight')
    assert.equal(await text('hourVal'), '06:01')
    await page.locator('#level').press('Home')
    await click('#mute')
    assert.equal(await text('levelVal'), '32%')
    for (const id of ['glow', 'activity']) {
      await page.locator('#' + id).press('ArrowLeft')
      assert.equal(await text(id + 'Val'), '99%')
      await page.locator('#' + id).press('ArrowRight')
    }
  }
  await click('#presets button:nth-child(2)')
  assert.equal(await text('phase'), '双星正午')
  await click('#close')
  assert.equal(await page.isVisible('#panel'), false)
  row.noon = await sample(page)
  assert(row.noon.mean > row.night.mean + 9)
  if (!mobile) await shot('02-noon')
  await click('#tune')
  await click('#presets button:nth-child(3)')
  await click('#weather button:nth-child(2)')
  await click('#close')
  await page.waitForTimeout(460)
  assert.equal(await text('shield'), '护盾受击')
  row.storm = await sample(page)
  assert(row.storm.red > row.night.red + 150)
  if (!mobile) await shot('03-storm')
  await click('#tune')
  await click('#weather button:nth-child(3)')
  await click('#pulse')
  await page.waitForFunction(() => document.querySelector('#shield').textContent === '脉冲扩散')
  await click('#sound')
  assert.equal(await page.locator('#sound').getAttribute('aria-label'), '开启声音')
  await click('#sound')
  await click('#tune')
  await click('#weather button:first-child')
  await click('#close')
  await page.waitForFunction(() => document.querySelector('#shield').textContent === '护盾稳定')
  const positions = new Set()
  for (let i = 0; i < 4; i++) {
    await click('[data-zone="' + i + '"]')
    await page.waitForFunction(
      (expected) => document.querySelector('#area').textContent === expected,
      zones[i],
    )
    await settle()
    positions.add(await camera())
    row.zones ??= []
    row.zones.push(await sample(page))
    if (!mobile && i < 3) await shot(['04-grove', '05-spring', '09-bridge'][i])
    if (i === 2) {
      await click('#walk')
      await mode('walk')
      await layout(page)
      const upper = (await camera()).split(',').map(Number)
      assert(upper[1] > 19)
      row.bridge = upper
      if (!mobile) {
        await page.keyboard.down('w')
        await page.waitForTimeout(420)
        await page.keyboard.up('w')
        const moved = (await camera()).split(',').map(Number)
        assert(moved[1] > upper[1])
        await shot('10-skywalk')
      }
    }
  }
  assert.equal(positions.size, 4)
  console.log('Zone positions', ...positions)
  await click('#walk')
  await mode('walk')
  const before = await camera()
  await layout(page)
  if (!mobile) {
    await page.keyboard.down('w')
    await page.waitForTimeout(280)
    await page.keyboard.up('w')
    const normal = await camera()
    assert(Number(before.split(',')[2]) - Number(normal.split(',')[2]) > 1)
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.waitForSelector('canvas[data-sprinting="true"]')
    await page.waitForTimeout(310)
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await page.waitForSelector('canvas[data-sprinting="false"]')
    assert(Number(normal.split(',')[2]) - Number((await camera()).split(',')[2]) > 3)
    row.normal = normal
    await shot('06-walk')
    await page.mouse.move(535, 384)
    await page.mouse.down()
    await page.mouse.move(749, 391, { steps: 5 })
    await page.mouse.up()
  } else {
    await click('#boost')
    await page.waitForSelector('canvas[data-sprinting="true"]')
    const b = await page.locator('#stick').boundingBox()
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    await touch('touchStart', [{ x: b.x + 54, y: b.y + 54 }])
    await touch('touchMove', [{ x: b.x + 54, y: b.y + 21 }])
    await page.waitForTimeout(410)
    await touch('touchEnd', [])
    await click('#boost')
    await page.waitForSelector('canvas[data-sprinting="false"]')
    assert(Number(before.split(',')[2]) - Number((await camera()).split(',')[2]) > 4)
    await touch('touchStart', [{ x: 201, y: 322 }])
    await touch('touchMove', [{ x: 277, y: 286 }])
    await touch('touchEnd', [])
  }
  row.walk = [before, await camera()]
  assert.notEqual(...row.walk)
  console.log('Walk positions', row.walk)
  await click('#tour')
  await mode('tour')
  const start = await camera()
  await page.waitForTimeout(384)
  assert.notEqual(start, await camera())
  assert((await text('subtitle')).length > 5)
  await layout(page)
  if (mobile) {
    await page.touchscreen.tap(122, 375)
  } else {
    await page.keyboard.press('Space')
    await mode('orbit')
    await click('#tour')
    await mode('tour')
    await page.mouse.move(605, 301)
    await page.mouse.down()
    await page.mouse.move(653, 363, { steps: 3 })
    await page.mouse.up()
  }
  await mode('orbit')
  console.log('Exited tour')
  await click('#reset')
  await page.waitForFunction((home) => document.querySelector('canvas').dataset.camera === home, home)
  await settle()
  const x = viewport.width / 2,
    y = viewport.height / 2
  if (mobile) await page.touchscreen.tap(x, y)
  else {
    await page.mouse.move(x, y)
    await page.waitForSelector('#cursor:visible')
    assert.match(await text('cursor'), /螺旋之心/)
    await page.mouse.click(x, y)
  }
  await page.waitForSelector('#profile:visible')
  assert.match(await text('profile'), /螺旋之心/)
  await layout(page)
  await click('#all')
  await layout(page)
  assert.match(await text('records'), /1 \/ 8/)
  await page.reload()
  await mode('orbit')
  await click('#book')
  assert.match(await text('records'), /1 \/ 8/)
  assert.match(await text('records'), /螺旋之心/)
  await click('#find6')
  await page.waitForFunction(() => document.querySelector('#area').textContent === '中央生态核塔')
  await settle()
  await page.waitForSelector('#tracking')
  if (!mobile) {
    // 依次使用图鉴定位，验证八个档案、重复扫描和最终进度
    const names = [
      '潮汐伞菌',
      '星纱光鳐',
      '棱光石英',
      '雾生泉眼',
      '逆磁岩岛',
      '逐风绒球',
      '螺旋之心',
      '蜂巢光盾',
    ]
    for (const id of [6, 0, 1, 2, 3, 4, 5, 7]) {
      if (id !== 6) await click('#find' + id)
      await page.waitForSelector('#tracking:visible')
      await page.locator('#tracking').press('Enter')
      await page.waitForSelector('#profile:visible')
      assert((await text('profile')).includes(names[id]))
      if (id === 0) {
        await page.waitForTimeout(570)
        await shot('07-scan')
      }
      await click('#all')
    }
    assert.match(await text('records'), /8 \/ 8/)
    console.log('Completed archive entries', names.length)
  }
  console.log('Verified persistence and tracking')
  await page.close()
}

try {
  for (const software of [false, true]) {
    const browser = await chromium.launch({
      ...settings,
      args: ['--enable-unsafe-swiftshader', ...(software ? ['--use-angle=swiftshader'] : [])],
    })
    console.log('Chrome', browser.version())
    try {
      await run(browser, false, software)
      if (!software) await run(browser, true)
    } finally {
      await browser.close()
    }
  }
  console.log('Results', JSON.stringify(results, null, 2))
  assert.deepEqual(errors, [])
  assert.deepEqual(exceptions, [])
  assert.deepEqual(external, [])
} finally {
  console.log('Diagnostics', JSON.stringify({ errors, exceptions, external }))
  await server.close()
}
