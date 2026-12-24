import { album, chapters } from './album.js'

const byId = (id) => document.getElementById(id)
const viewer = byId('viewer')
const image = byId('snapshot')
const film = byId('film')
const play = byId('playClip')
const retry = byId('retry')
const covers = __ALBUM_COVERS__
const pad = (number) => String(number).padStart(2, '0')
const duration = (seconds) => {
  const total = Math.round(seconds)
  return `${Math.floor(total / 60)}:${pad(total % 60)}`
}
const loop = (i, n) => (i + n) % n
let index = 0
let page = 0
const pages = chapters.map(() => [])
const cards = album.map((entry, i) => {
  const { poster, seconds } = covers[entry.id]
  const button = document.createElement('button')
  button.className = 'photo'
  button.hidden = true
  button.dataset.title = entry.title
  button.dataset.id = entry.id
  const thumb = new Image()
  thumb.draggable = false
  thumb.src = poster
  thumb.alt = entry.alt
  button.append(thumb)
  if (seconds) {
    const badge = document.createElement('span')
    badge.className = 'videoBadge'
    badge.setAttribute('aria-hidden', 'true')
    badge.innerHTML = '<svg><use href="#play"/></svg><span>' + duration(seconds) + '</span>'
    button.append(badge)
  }
  button.setAttribute('aria-label', (seconds ? '播放视频，' : '查看照片，') + entry.title)
  button.onclick = () => {
    display(i)
    viewer.showModal()
    if (seconds) startVideo()
  }
  byId('memories').append(button)
  pages[entry.page].push(button)
  return button
})

export function selectPage(number) {
  for (const card of pages[page]) card.hidden = true
  page = loop(number, pages.length)
  byId('pageTitle').textContent = chapters[page].title
  byId('pageNumber').textContent = `${pad(page + 1)} / ${pad(pages.length)}`
  return pages[page]
}

function stopVideo() {
  film.hidden = true
  if (!film.hasAttribute('src')) return
  film.pause()
  film.removeAttribute('src')
  film.removeAttribute('poster')
  film.load()
}
function startVideo() {
  const entry = album[index]
  const { poster, seconds } = covers[entry.id]
  if (!seconds) return
  retry.hidden = play.hidden = image.hidden = true
  film.hidden = false
  film.poster = poster
  film.src = `album/${entry.id}.mp4`
  film.setAttribute('aria-label', entry.alt)
  // If the browser requires another gesture, the native controls remain available.
  film.play().catch(() => {
    if (film.error) retry.hidden = false
  })
}
function display(i) {
  stopVideo()
  index = loop(i, album.length)
  const { id, alt, title, note } = album[index]
  const { poster, seconds } = covers[id]
  image.hidden = false
  image.alt = alt
  image.src = seconds ? poster : `album/${id}.webp`
  play.hidden = !seconds
  if (seconds) {
    play.querySelector('span').textContent = duration(seconds)
    play.setAttribute('aria-label', '播放视频，' + title)
  }
  retry.hidden = true
  byId('caption').textContent = title
  byId('wish').textContent = note
  byId('counter').textContent = `${index + 1} / ${album.length}`
  viewer.scrollTop = 0
}
film.onerror = () => {
  if (film.hasAttribute('src') && !film.hidden) retry.hidden = false
}
image.onerror = () => {
  if (!image.hidden) retry.hidden = false
}
retry.onclick = () => {
  display(index)
  if (covers[album[index].id].seconds) startVideo()
}
play.onclick = startVideo
image.onclick = () => {
  if (!play.hidden) startVideo()
}
byId('previous').onclick = () => display(index - 1)
byId('next').onclick = () => display(index + 1)

// Let the native player keep its seek bar, volume slider and fullscreen controls.
function swipe(element, enabled, turn) {
  let start = null
  let moved = false
  element.addEventListener('pointerdown', (event) => {
    moved = false
    if (!enabled() || event.button !== 0 || !event.isPrimary) {
      start = null
      return
    }
    if (event.target === film && event.clientY > film.getBoundingClientRect().bottom - 70) return
    start = { x: event.clientX, y: event.clientY, id: event.pointerId }
    if (event.target !== film) event.target.setPointerCapture(event.pointerId)
  })
  element.addEventListener('pointercancel', () => { start = null })
  element.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.id) return
    const dx = start.x - event.clientX
    const dy = start.y - event.clientY
    start = null
    if (Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.3)) {
      moved = true
      turn(Math.sign(dx))
    }
  })
  element.addEventListener('click', (event) => {
    if (moved && event.detail) {
      event.stopPropagation()
      event.preventDefault()
    }
    moved = false
  }, true)
}

export function bindGallery(isAlbum, update) {
  const changePage = (dir) => update(page + dir)
  byId('prevPage').onclick = () => changePage(-1)
  byId('nextPage').onclick = () => changePage(1)
  swipe(byId('stage'), isAlbum, changePage)
  swipe(byId('media'), () => viewer.open, (dir) => display(index + dir))
  viewer.addEventListener('close', () => {
    stopVideo()
    if (isAlbum() && page !== album[index].page) {
      update(album[index].page)
      cards[index].focus({ preventScroll: true })
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !film.paused) film.pause()
  })
  return (dir) => {
    if (viewer.open) {
      if (document.activeElement !== film) display(index + dir)
    } else {
      changePage(dir)
    }
  }
}
