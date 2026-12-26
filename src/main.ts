import './style.css'
import { Archive, Climate, entries, hours, presets, zones, weatherNames, clamp, V } from './model'
import { createWorld } from './world'
import { Navigation } from './navigation'
import { Ambience } from './sound'
import { icon, type Icon } from './icons'

const $ = (id: string) => document.getElementById(id)!
const canvas = $('world') as HTMLCanvasElement
const climate = new Climate()
const archive = new Archive()
const sound = new Ambience()
const world = createWorld(canvas, climate)
const nav = new Navigation(world.camera, canvas)
const glyphs: Icon[] = ['grove', 'pool', 'cliff', 'core']
const shortcuts = ['巨菌林海', '灵泉瀑布', '浮空岩桥', '生态核塔']
const captions = [
  '双星照耀着赭红荒原。蜂巢光盾之下，四片生境共享一次呼吸。',
  '潮汐伞菌张开透光的菌褶，星纱光鳐追逐它们释放的孢子。',
  '岩壁上的荧光瀑布汇入灵泉，水雾掠过石英晶簇。',
  '地底矿脉托起了整座岩岛，逐风绒球在磁场中寻找落脚点。',
  '螺旋之心汇集双星的能量，循环环带将新鲜空气送回林间。',
]
const button = (id: string, name: Icon, label: string, compact = false) =>
  `<button id="${id}" title="${label}" aria-label="${label}">${icon(name)}${compact ? '' : label}</button>`
const options = (id: string, names: string[]) =>
  `<div class="options" id="${id}">${names.map((n, i) => `<button data-value="${i}">${n}</button>`).join('')}</div>`
const slider = (id: string, label: string, value: number, max = 200) =>
  `<label>${label}<output id="${id}Val"></output><input id="${id}" type="range" min="0" max="${max}" value="${value}" aria-label="${label}"></label>`
$('hud').innerHTML = `
<header>
  <div class="brand">${icon('logo')}<h1>异星生态穹顶<small>EXO-BIODOME</small></h1></div>
  <div class="meters glass"><span>${icon('map')}<b id="area"></b></span><span id="barrier">${icon('shield')}<b id="shield"></b></span><span><i id="clock"></i><b id="phase"></b></span></div>
</header>
<aside class="glass" id="tools">
  ${button('tune', 'tune', '环境调控', true)}
  ${button('book', 'book', '生态图鉴', true)}
  ${button('sound', 'volume', '静音', true)}
  ${button('reset', 'reset', '重置视角', true)}
</aside>
<div id="caption" hidden><strong id="tourName"></strong><div id="subtitle"></div></div>
<button id="tracking" hidden aria-label="扫描定位目标">${icon('scan')}扫描</button>
<div id="cursor" hidden></div>
<div id="reticle" hidden>${icon('cross')}</div>
<button id="boost" class="glass" hidden>疾跑</button>
<div id="stick" hidden><i></i></div>
<footer>
  <div id="help"></div>
  <div id="dock">
    <nav class="glass" id="modes">${button('orbit', 'orbit', '轨道')}${button('walk', 'walk', '漫步')}${button('tour', 'tour', '导览')}</nav>
    <nav class="glass" id="zones">${zones.map((zone, i) => `<button data-zone="${i}" title="${zone}" aria-label="${zone}">${icon(glyphs[i])}${shortcuts[i]}</button>`).join('')}</nav>
  </div>
</footer>
<section class="glass" hidden id="panel">
  <div class="heading"><h2 id="heading"></h2>${button('close', 'close', '关闭', true)}</div>
  <div id="settings">
    <h3>双星昼夜</h3>${options('presets', presets)}
    ${slider('hour', '恒星时', 0, 1439)}
    <h3>气象系统</h3>${options('weather', weatherNames)}
    ${slider('glow', '生物荧光', 100)}
    ${slider('activity', '生态活跃度', 100)}
    ${slider('level', '环境音量', 32, 100)}
    ${button('pulse', 'pulse', '全域生态脉冲')}
    <div class="more">${button('home', 'reset', '重置视角')}${button('catalog', 'book', '生态图鉴')}${button('mute', 'volume', '静音')}</div>
  </div>
  <div id="records"></div>
  <div id="profile"></div>
</section>`
const on = (id: string, fn: () => void) => $(id).addEventListener('click', fn)
const write = (id: string, text: string) => {
  if ($(id).textContent !== text) $(id).textContent = text
}
const select = (el: Element, active: boolean) => {
  if (el.getAttribute('aria-pressed') !== String(active)) el.setAttribute('aria-pressed', String(active))
}
const panel = $('panel')
let opened = ''
let tracked = -1
function show(tab = '') {
  panel.scrollTop = 0
  if (tab && document.pointerLockElement) document.exitPointerLock()
  opened = tab
  tracked = -1
  $('tracking').hidden = true
  panel.hidden = !tab
  for (const id of ['records', 'settings', 'profile']) $(id).hidden = tab !== id
  $('heading').innerHTML =
    tab === 'profile'
      ? icon('scan') + '生态档案'
      : tab === 'settings'
        ? icon('tune') + '环境调控'
        : icon('book') + '生态图鉴'
  select($('tune'), tab === 'settings')
  select($('book'), tab === 'records')
  $('hud').classList.toggle('open', !!tab)
  $('cursor').hidden = true
}
on('tune', () => show(opened === 'settings' ? '' : 'settings'))
on('close', () => show())
function focus(zone: number) {
  show()
  if (zone === -1) nav.reset()
  else nav.focus(zone)
}
function records() {
  if (opened === 'records') {
    show()
    return
  }
  show('records')
  $('records').innerHTML = `
    <p class="count">已解锁 <strong>${archive.ids.size} / ${entries.length}</strong></p>
    ${entries
      .map(([name, zone], i) => {
        const known = archive.ids.has(i)
        return `<div class="entry">
        <button data-id="${i}" ${known ? '' : 'disabled'}>${icon(known ? (glyphs[zone] ?? 'shield') : 'lock')}<span>${known ? name : '待扫描 · 0' + (i + 1)}<small>${zones[zone] ?? '能量穹顶'}</small></span></button>
        ${button('find' + i, 'cross', '定位')}</div>`
      })
      .join('')}
    <small>${archive.persisted ? '点击场景中的生物、晶体或装置扫描。' : '本地存储不可用，进度仅在本次访问中保留。'}</small>`
  entries.forEach(([, zone], i) =>
    on('find' + i, () => {
      const offsets = [V(10, 3, 17), V(6, 2, 18), V(9, 2, 15), V(-8, 6, 16), V(-21, 2, 17), V(-6, 3, 8)]
      if (offsets[i]) {
        show()
        nav.track(zone, world.locate(i), offsets[i])
      } else focus(zone)
      tracked = i
    }),
  )
  document
    .querySelectorAll<HTMLButtonElement>('[data-id]')
    .forEach((btn) => (btn.onclick = () => profile(Number(btn.dataset.id))))
}
function profile(id: number, isNew = false) {
  const [name, zone, type, desc] = entries[id]
  show('profile')
  $('profile').innerHTML = `
    <p class="count">${isNew ? '首次发现' : '扫描记录'} <strong>编号 0${id + 1}</strong></p>
    <div class="specimen">${icon(glyphs[zone] ?? 'shield')}</div>
    <h2>${name}</h2><small>${type}　·　${zones[zone] ?? '能量穹顶'}</small>
    <p class="desc">${desc}</p>
    <button id="all">生态图鉴　${archive.ids.size} / 8 ${icon('arrow')}</button>`
  on('all', records)
}
on('book', records)
on('catalog', records)
for (const id of ['reset', 'home', 'orbit']) on(id, () => focus(-1))
on('walk', () => {
  show()
  nav.walk()
})
on('tour', () => {
  show()
  nav.tour()
})
on('pulse', () => {
  climate.pulse = 1
  sound.play('pulse')
  show()
})
const zoneButtons = document.querySelectorAll<HTMLButtonElement>('[data-zone]')
zoneButtons.forEach((btn, i) => (btn.onclick = () => focus(i)))

function syncAudio() {
  sound.level()
  const label = sound.muted ? '开启声音' : '静音'
  $('sound').title = label
  $('sound').setAttribute('aria-label', label)
  $('sound').innerHTML = icon(sound.muted ? 'mute' : 'volume')
  $('mute').innerHTML = $('sound').innerHTML + (sound.muted ? '有声' : '静音')
  $('mute').setAttribute('aria-label', label)
}
for (const id of ['sound', 'mute'])
  on(id, () => {
    if (sound.muted && sound.volume === 0) {
      const level = $('level') as HTMLInputElement
      level.value = level.defaultValue
      level.dispatchEvent(new Event('input'))
      return
    }
    sound.muted = !sound.muted
    syncAudio()
  })
function syncEnvironment() {
  Array.from($('presets').children).forEach((el, i) => select(el, hours[i] === climate.hour))
  Array.from($('weather').children).forEach((el, i) => select(el, i === climate.weather))
  $('clock').innerHTML = icon(climate.sun < 0 ? 'moon' : 'sun')
  write('phase', climate.label)
  $('barrier').classList.toggle('warning', climate.storm)
}
for (const id of ['level', 'hour', 'glow', 'activity']) {
  const el = $(id) as HTMLInputElement
  const sync = () => {
    const n = +el.value
    const pct = (n / +el.max) * 100
    el.style.setProperty('--pct', pct + '%')
    write(
      id + 'Val',
      id === 'hour'
        ? [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
        : n + '%',
    )
    if (id === 'level') {
      sound.volume = n / 100
      sound.muted = n === 0
      syncAudio()
    } else if (id === 'hour') {
      climate.hour = n / 60
      syncEnvironment()
    } else if (id === 'glow') climate.glow = n / 100
    else climate.activity = n / 100
  }
  el.oninput = sync
  sync()
}
document.querySelectorAll<HTMLButtonElement>('[data-value]').forEach(
  (btn) =>
    (btn.onclick = () => {
      const index = Number(btn.dataset.value)
      if (btn.parentElement?.id === 'presets') {
        ;($('hour') as HTMLInputElement).value = String(hours[index] * 60)
        $('hour').dispatchEvent(new Event('input'))
      } else climate.weather = index
      syncEnvironment()
    }),
)
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => sound.start(), true)
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('button')) sound.play('switch')
})
on('boost', () => {
  nav.boost = !nav.boost
})
const stick = $('stick')
function joystick(e: PointerEvent) {
  if (!stick.hasPointerCapture(e.pointerId)) return
  const rect = stick.getBoundingClientRect()
  nav.stick
    .set((e.clientX - rect.x - rect.width / 2) / 32, (e.clientY - rect.y - rect.height / 2) / 32)
    .clampLength(0, 1)
  stick.firstElementChild!.setAttribute(
    'style',
    `transform:translate(${nav.stick.x * 32}px,${nav.stick.y * 32}px)`,
  )
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  joystick(e)
}
stick.onpointermove = joystick
stick.onlostpointercapture = () => {
  nav.stick.set(0, 0)
  stick.firstElementChild!.removeAttribute('style')
}

on('tracking', () => {
  const p = world.locate(tracked)
  world.scan(tracked, p)
  sound.play('scan', clamp(p.project(world.camera).x, -1, 1))
  profile(tracked, archive.scan(tracked))
})
function scan(x = innerWidth / 2, y = innerHeight / 2) {
  const hit = world.cast(x, y)
  if (!hit) return
  world.scan(hit.id, hit.point)
  profile(hit.id, archive.scan(hit.id))
  sound.play('scan', (x / innerWidth) * 2 - 1)
}
let press: PointerEvent | undefined, hover: PointerEvent | undefined
let skipScan = false
document.addEventListener(
  'pointerdown',
  () => {
    skipScan = nav.mode === 'tour'
  },
  true,
)
canvas.addEventListener('pointerdown', (e) => {
  press = e.isPrimary ? e : undefined
  tracked = -1
  $('tracking').hidden = true
  $('cursor').hidden = true
  hover = undefined
})
canvas.addEventListener('pointerup', (e) => {
  if (
    !skipScan &&
    press &&
    e.button === 0 &&
    Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 6
  ) {
    if (opened) show()
    else if (document.pointerLockElement) scan()
    else scan(e.clientX, e.clientY)
  }
  press = undefined
})
canvas.addEventListener('pointermove', (e) => {
  if (
    e.pointerType === 'mouse' &&
    !e.buttons &&
    !opened &&
    !document.pointerLockElement &&
    nav.mode !== 'tour'
  )
    hover = e
  else $('cursor').hidden = true
})
canvas.addEventListener('pointerleave', () => {
  hover = undefined
  $('cursor').hidden = true
})
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') show()
  if (e.target instanceof HTMLInputElement || e.repeat) return
  if (e.code === 'KeyE') scan()
  if (e.code === 'KeyL' && nav.mode === 'walk' && canvas.requestPointerLock && !document.pointerLockElement)
    void canvas.requestPointerLock()?.catch(() => {})
})
let last = performance.now(),
  lastMode = ''
function render(now: number) {
  const dt = clamp((now - last) * 0.001, 0, 0.1)
  last = now
  nav.update(dt)
  const { mode, zone } = nav
  const inTour = mode === 'tour'
  if (mode !== lastMode) {
    lastMode = mode
    for (const id of ['walk', 'orbit', 'tour']) select($(id), mode === id)
    $('reticle').hidden = $('boost').hidden = stick.hidden = mode !== 'walk'
    $('caption').hidden = !inTour
    $('cursor').hidden = true
    $('help').innerHTML = inTour
      ? '拖动或按任意键结束导览'
      : mode === 'walk'
        ? '<span>WASD 移动　·　Shift 疾跑　·　拖动环视　·　E 扫描　·　L 锁定鼠标</span><em>摇杆移动　·　划屏环视　·　轻触扫描</em>'
        : '<span>拖动环绕　·　滚轮缩放　·　点击扫描</span><em>滑动环绕　·　双指缩放　·　轻触扫描</em>'
  }
  select($('boost'), nav.sprinting)
  canvas.dataset.sprinting = String(nav.sprinting)
  write('area', zones[zone] ?? '穹顶全景')
  write('shield', climate.shield)
  if (inTour) {
    write('tourName', zones[zone] ?? '穹顶全景')
    write('subtitle', captions[zone + 1])
  }
  zoneButtons.forEach((btn, i) => select(btn, i === zone))
  sound.update(climate.weather)
  world.draw(dt)
  if (tracked >= 0 && !nav.flight) {
    const q = world.locate(tracked).project(world.camera)
    const mark = $('tracking')
    mark.hidden = q.z > 1 || q.z < -1
    mark.style.left = clamp(((1 + q.x) * innerWidth) / 2, 55, innerWidth - 70) + 'px'
    mark.style.top = clamp(((1 - q.y) * innerHeight) / 2, 128, innerHeight - 173) + 'px'
  }
  if (hover) {
    const { clientX: x, clientY: y } = hover
    const hit = world.cast(x, y)
    const label = $('cursor')
    label.hidden = !hit
    canvas.style.cursor = hit ? 'crosshair' : 'grab'
    if (hit) {
      label.style.left = clamp(x + 16, 6, innerWidth - 156) + 'px'
      label.style.top = clamp(y + 19, 6, innerHeight - 46) + 'px'
      label.innerHTML = icon('scan') + entries[hit.id][0]
    }
    hover = undefined
  }
  canvas.dataset.mode = mode
  canvas.dataset.camera = world.camera.position
    .toArray()
    .map((n) => n.toFixed(3))
    .join(',')
  canvas.dataset.busy = String(!!nav.flight)
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
