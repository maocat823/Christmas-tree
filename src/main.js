import { createTree, project } from './tree.js'
import { winter } from './night.js'
import { selectPage, bindGallery } from './gallery.js'

const byId = (id) => document.getElementById(id)
const night = byId('night'),
  stage = byId('stage'),
  note = byId('note'),
  viewer = byId('viewer')
const rotate = byId('rotate'),
  scatter = byId('scatter'),
  motion = byId('motion'),
  full = byId('fullview')
let photos = selectPage(0)
const tree = createTree(byId('tree')),
  weather = winter(byId('weather'))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('(max-aspect-ratio: 6/5)')
const TAU = 2 * Math.PI
const clamp = (x) => Math.max(0, Math.min(1, x))
const mix = (a, b, t) => a + (b - a) * t
function cubicInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}
const hang = [
  [0.735, -0.85, -11],
  [0.585, 0.84, 10],
  [0.427, -1.0, -8],
  [0.336, 2.88, 9],
  [0.255, 0.96, 11],
  [0.138, -0.27, -7],
]
let box,
  layout,
  open = false,
  paused = reduced.matches,
  progress = 0,
  angle = 0,
  time = 0,
  velocity = 0,
  rest = 0
let drag = null,
  suppressClick = false,
  frame = 0,
  last = 0,
  dirty = true
const modal = () => note.open || viewer.open
function measure() {
  const width = night.clientWidth,
    height = night.clientHeight,
    portrait = narrow.matches
  const safeTop = document.querySelector('header').getBoundingClientRect().bottom
  const safeBottom = byId('greeting').getBoundingClientRect().top
  const titleBottom = document.querySelector('.script').getBoundingClientRect().bottom
  const start = portrait ? Math.max(safeTop + 32, titleBottom + height * 0.05) : height * 0.099
  const base = Math.min(height * (portrait ? 0.701 : 0.685), safeBottom - height * 0.063)
  const size = Math.max(110, Math.min(base - start, width * 0.92))
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3600000 / (width * height)))
  box = { width, height, size, base, dpr }
  const cols = portrait ? 2 : 3,
    rows = Math.ceil(photos.length / cols)
  const room = safeBottom - safeTop - 24
  const step = Math.min(room / rows, (width * 0.9) / cols, portrait ? 225 : 300)
  const albumSize = step * 0.75,
    card = Math.max(44, Math.min(92, size * 0.126))
  const targets = photos.map((_, i) => {
    const row = Math.floor(i / cols)
    const rowCount = Math.min(cols, photos.length - row * cols)
    return [
      width / 2 + ((i % cols) - (rowCount - 1) / 2) * step * (portrait ? 1.07 : 1.15),
      safeTop + room / 2 + 12 + (row - (rows - 1) / 2) * step,
    ]
  })
  layout = { targets, albumSize, card }
  night.style.setProperty('--size', size + 'px')
  night.style.setProperty('--base', base + 'px')
  tree.resize(box)
  weather.resize(box)
  requestDraw()
}
function placePhotos(p) {
  const { width, size, base } = box,
    { card, targets, albumSize } = layout
  const sin = Math.sin(angle),
    cos = Math.cos(angle)
  const cardSize = mix(card, albumSize, p)
  night.style.setProperty('--card', cardSize + 'px')
  night.style.setProperty('--formed', 1 - p)
  night.style.setProperty('--spread', p)
  photos.forEach((photo, i) => {
    const [h, a, twist] = hang[i],
      r = 0.04 + 0.415 * (1 - h) ** 0.87
    const [x, y, z, zoom] = project(Math.sin(a) * r, h, Math.cos(a) * r, sin, cos)
    const [dx, dy] = targets[i]
    const opacity = mix(clamp((z / r + 0.18) * 4.1), 1, p)
    const left = mix(width / 2 + x * size, dx, p) - cardSize * 0.5
    const top = mix(base - y * size, dy, p) - cardSize * 0.565
    const scale = mix(zoom - 0.03, 1, p),
      deg = mix(twist, twist * 0.49, p)
    photo.style.transform = `translate3d(${left}px,${top}px,0) rotate(${deg}deg) scale(${scale})`
    photo.style.zIndex = Math.round(20 + z * 20)
    photo.style.opacity = opacity
    const hidden = opacity < 0.4 && !(drag && photo.hasPointerCapture(drag.id))
    if (photo.hidden !== hidden) photo.hidden = hidden
  })
}
function requestDraw() {
  dirty = true
  if (!frame && !document.hidden) frame = requestAnimationFrame(draw)
}
function draw(now) {
  frame = 0
  if (modal() || document.hidden) {
    last = 0
    return
  }
  const dt = last ? Math.min((now - last) / 1000, 0.065) : 0
  if (!dirty && !paused && dt < 1 / 46) {
    frame = requestAnimationFrame(draw)
    return
  }
  last = now
  dirty = false
  if (!paused) {
    time += dt
    const focused = stage.contains(document.activeElement) && document.activeElement.matches(':focus-visible')
    if (!drag && !open && !focused) {
      angle += dt * (velocity + (time > rest ? 0.071 : 0))
      velocity *= Math.exp(-3.9 * dt)
    }
  }
  const target = Number(open)
  if (paused || reduced.matches) progress = target
  else progress = clamp(progress + (open ? dt : -dt) / 1.12)
  const p = cubicInOut(progress)
  tree.draw(angle, time, p)
  weather.draw(time)
  placePhotos(p)
  if (!paused) frame = requestAnimationFrame(draw)
}
const navigate = bindGallery(() => open, (page) => {
  photos = selectPage(page)
  measure()
  placePhotos(cubicInOut(progress))
})
function changeMode(value) {
  open = value
  velocity = 0
  night.classList.toggle('open', open)
  scatter.setAttribute('aria-pressed', String(open))
  scatter.querySelector('span').textContent = open ? '聚成圣诞树' : '星光相册'
  scatter.querySelector('use').setAttribute('href', open ? '#fir' : '#gallery')
  byId('pages').hidden = !open
  byId('guide').textContent = open ? '9 张照片 · 17 段视频 · 左右滑动翻页' : '拖动旋转 · 轻触相框'
  rotate.disabled = byId('star').disabled = open
  if (!open) photos = selectPage(0)
  measure()
}
scatter.onclick = () => changeMode(!open)
function setPause(value) {
  paused = value
  velocity = 0
  last = 0
  motion.setAttribute('aria-label', paused ? '继续动画' : '暂停动画')
  motion.querySelector('use').setAttribute('href', paused ? '#play' : '#pause')
  requestDraw()
}
motion.onclick = () => setPause(!paused)
reduced.addEventListener('change', (e) => setPause(e.matches))
function launch() {
  if (open) changeMode(false)
  weather.celebrate(time, paused)
  byId('status').textContent = '大哥，愿你岁岁平安，圣诞快乐！'
  requestDraw()
}
byId('fire').onclick = byId('star').onclick = launch
byId('finale').onclick = () => {
  note.close()
  launch()
}
function nudge(sign) {
  angle += (sign * TAU) / 9
  velocity = 0
  rest = time + 3
  requestDraw()
}
rotate.onclick = () => nudge(1)
stage.addEventListener('pointerdown', (e) => {
  suppressClick = false
  if (open || !e.isPrimary || e.button !== 0) return
  const target = e.target.closest('button')
  if (!target) return
  target.setPointerCapture(e.pointerId)
  drag = { x: e.clientX, prev: e.clientX, when: e.timeStamp, id: e.pointerId }
  velocity = 0
})
stage.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!suppressClick && Math.abs(e.clientX - drag.x) < 6) return
  suppressClick = true
  const delta = ((e.clientX - drag.prev) * 4.5) / box.size
  angle += delta
  velocity = Math.max(-4, Math.min(4, (1000 * delta) / Math.max(12, e.timeStamp - drag.when)))
  drag.prev = e.clientX
  drag.when = e.timeStamp
  requestDraw()
})
function release(e) {
  if (!drag || drag.id !== e.pointerId) return
  if (paused || e.timeStamp - drag.when > 100) velocity = 0
  drag = null
  rest = time + 3
  requestDraw()
}
stage.addEventListener('pointerup', release)
stage.addEventListener('pointercancel', release)
stage.addEventListener('lostpointercapture', release)
stage.addEventListener(
  'click',
  (e) => {
    if (suppressClick && e.detail) {
      e.stopPropagation()
      e.preventDefault()
    }
    suppressClick = false
  },
  true,
)

byId('read').onclick = () => {
  note.showModal()
  note.scrollTop = 0
}
for (const dialog of [note, viewer]) {
  dialog.querySelector('.close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  dialog.onclose = () => {
    last = 0
    requestDraw()
  }
}
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || note.open) return
  if (e.key === 'Escape' && open && !viewer.open) {
    changeMode(false)
    scatter.focus()
  }
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  const dir = e.key === 'ArrowLeft' ? -1 : 1
  if (viewer.open || open) navigate(dir)
  else nudge(dir)
})
full.hidden = !document.fullscreenEnabled
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    full.hidden = true
  }
}
document.addEventListener('fullscreenchange', () => {
  const active = !!document.fullscreenElement
  full.setAttribute('aria-label', active ? '退出全屏' : '进入全屏')
  full.querySelector('use').setAttribute('href', active ? '#small' : '#full')
  measure()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    last = 0
    requestDraw()
  }
})
window.addEventListener('resize', measure)
setPause(paused)
measure()
document.fonts.ready.then(measure)
