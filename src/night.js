import { random } from './tree.js'

const TAU = Math.PI * 2
const palette = [
  [255, 176, 61],
  [255, 103, 110],
  [101, 218, 255],
  [255, 225, 154],
  [237, 155, 248],
]
function halo(color) {
  const c = document.createElement('canvas')
  c.width = c.height = 88
  const g = c.getContext('2d'),
    a = g.createRadialGradient(44, 44, 0, 44, 44, 44)
  for (const [stop, alpha] of [
    [0, 1],
    [0.08, 0.94],
    [0.2, 0.38],
    [0.48, 0.1],
    [1, 0],
  ])
    a.addColorStop(stop, 'rgba(' + color.join() + ',' + alpha + ')')
  g.fillStyle = a
  g.fillRect(0, 0, 88, 88)
  return c
}
export function winter(canvas) {
  const g = canvas.getContext('2d'),
    rand = random(1012)
  const mist = halo([202, 232, 255]),
    lamps = palette.map(halo)
  const flakes = Array.from({ length: 530 }, () => ({
    x: rand(),
    y: rand(),
    d: rand() ** 3,
    t: rand() * TAU,
  }))
  let w,
    h,
    unit,
    show = -15
  const shells = []
  function shell(x, y, t, index, large) {
    const color = palette[index],
      radius = (large ? 0.26 : 0.15) * unit
    const sparks = Array.from({ length: large ? 164 : 90 }, (_, i) => {
      const a = i * 2.39996,
        speed = radius * (1 - rand() ** 2 * 0.85) * (0.9 + rand() * 0.24)
      return { x: Math.cos(a) * speed, y: Math.sin(a) * speed, ttl: 0.8 + rand() * 0.96, split: i % 4 === 0 }
    })
    shells.push({ x: x * w, y: y * h, t, color, index, sparks })
  }
  function drawShell({ x, y, t, color, index, sparks }, time) {
    const age = time - t
    const lamp = lamps[index]
    if (age < -0.61) return
    if (age < 0) {
      const p = 1 + age / 0.61
      for (let j = 0; j < 28; j++) {
        const v = p - j * 0.004
        if (v < 0) break
        const r = unit * 0.037 * (1 - j / 28)
        g.drawImage(lamp, x + (1 - v) * 0.034 * w - r, y + (h * 0.78 - y) * (1 - v) ** 1.9 - r, 2 * r, 2 * r)
      }
      return
    }
    const pulse = unit * 0.48 * Math.exp(-age * 5)
    g.globalAlpha = 0.65
    g.drawImage(lamp, x - pulse, y - pulse, 2 * pulse, 2 * pulse)
    g.strokeStyle = 'rgb(' + color.join() + ')'
    g.lineWidth = Math.max(1, unit * 0.0016)
    const gravity = unit * 0.069
    const d = 1 - Math.exp(-3.6 * age),
      prev = Math.max(0, age - 0.105),
      tail = 1 - Math.exp(-3.6 * prev)
    for (const s of sparks) {
      if (age > s.ttl) continue
      const px = x + d * s.x,
        py = y + d * s.y + gravity * age * age
      g.globalAlpha = Math.min(1, (s.ttl - age) * 2) * (0.8 + 0.2 * Math.cos(26 * age + s.x))
      g.beginPath()
      g.moveTo(x + s.x * tail, y + s.y * tail + gravity * prev * prev)
      g.lineTo(px, py)
      g.stroke()
      const r = unit * (s.split ? 0.014 : 0.009)
      g.drawImage(lamp, px - r, py - r, r * 2, r * 2)
      if (s.split) {
        g.fillStyle = '#fff6c8'
        g.fillRect(px - 1, py - 1, 2, 2)
      }
    }
    g.globalAlpha = 1
  }
  return {
    resize(box) {
      w = box.width
      h = box.height
      unit = Math.min(h, w)
      shells.length = 0
      const dpr = Math.min(1.5, box.dpr)
      canvas.width = w * dpr
      canvas.height = h * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.lineCap = 'round'
    },
    celebrate(time, reduced) {
      if (reduced) {
        if (shells.length) {
          shells.length = 0
          return
        }
        shell(0.21, 0.28, time - 0.48, 0, false)
        shell(0.8, 0.21, time - 0.65, 1, true)
        return
      }
      if (time - show < 0.55) return
      show = time
      shells.length = 0
      ;[
        [0.22, 0.28, 0, 0],
        [0.78, 0.22, 0.42, 1],
        [0.63, 0.36, 1.04, 2],
        [0.15, 0.17, 1.48, 4],
        [0.32, 0.34, 1.8, 3],
        [0.84, 0.34, 2.14, 0],
        [0.55, 0.21, 2.55, 1],
        [0.29, 0.19, 3.12, 3],
        [0.71, 0.2, 3.22, 3],
      ].forEach(([x, y, delay, i], j) => shell(x, y, time + 0.51 + delay, i, j % 3 !== 2))
    },
    draw(time) {
      g.clearRect(0, 0, w, h)
      g.globalCompositeOperation = 'lighter'
      const count = Math.min(flakes.length, Math.ceil(110 + (w * h) / 4400))
      g.fillStyle = '#fffcec'
      for (let i = 0; i < count; i++) {
        const p = flakes[i],
          speed = 0.017 + p.d * 0.048
        const x = ((p.x * w + Math.cos(p.t + time * 0.71) * 12 + time * speed * 48) % (w + 20)) - 10
        const y = ((p.y + time * speed) % 1.06) * h - 10
        const scale = 0.52 + 1.92 * p.d
        g.globalAlpha = (0.34 + 0.52 * p.d) * (0.72 + 0.28 * Math.sin(p.t + time * 1.6))
        if (p.d > 0.6) g.drawImage(mist, x - 4 * scale, y - 4 * scale, scale * 8, scale * 8)
        else {
          g.beginPath()
          g.arc(x, y, scale, 0, TAU)
          g.fill()
        }
      }
      g.globalAlpha = 1
      for (let i = shells.length - 1; i >= 0; i--) {
        const fire = shells[i]
        if (time - fire.t > 1.82) shells.splice(i, 1)
        else drawShell(fire, time)
      }
    },
  }
}
