// A shared atlas keeps the WebGL and 2D paths visually consistent.
export function ornaments() {
  const atlas = document.createElement('canvas')
  atlas.width = 512
  atlas.height = 256
  const g = atlas.getContext('2d')
  const circle = (x, y, r, color) => {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, r, 0, 2 * Math.PI)
    g.fill()
  }
  function radial(x, y, r, colors) {
    const paint = g.createRadialGradient(x, y, 0, x, y, r)
    for (const [stop, c] of colors) paint.addColorStop(stop, c)
    return paint
  }
  function stroke(x, y, a, b, width, color) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(a, b)
    g.lineWidth = width
    g.strokeStyle = color
    g.stroke()
  }
  // Fir sprig pointing upwards, with stiff needles and a frosted tip.
  g.lineCap = 'round'
  stroke(64, 105, 64, 18, 5, '#767676')
  for (let i = 0; i < 36; i++) {
    const t = i / 36,
      rise = Math.sin(t * Math.PI) * 13 + 17
    const n = 10 + 27 * Math.sin(1 + t * 2.1)
    for (const dir of [-1, 1]) {
      const y = 109 - t * 76,
        x = 64 + dir * n * (0.8 + 0.2 * Math.cos(i * 8 + dir))
      stroke(64, y, x, y - rise, 5, '#757575')
      stroke(64, y - 3, x, y - rise - 3, 2.6, i % 3 ? '#d7d7d7' : '#fff')
    }
  }
  // Lacquer, gilded caps and reflected strings of lights.
  const palettes = [
    ['#ffce8a', '#ff4935', '#c50b13', '#600016', '#f45d31'],
    ['#fffee0', '#ffdb6a', '#d98b26', '#873416', '#ffe186'],
    ['#fffefa', '#fff9e1', '#ecccb0', '#7d6156', '#f6efe1'],
  ]
  palettes.forEach((colors, i) => {
    const x = 128 * (i + 1) + 64
    g.save()
    g.translate(x, 68)
    g.beginPath()
    g.arc(0, -55, 7, 0, 2 * Math.PI)
    g.lineWidth = 3
    g.strokeStyle = '#ffdf87'
    g.stroke()
    const cap = g.createLinearGradient(-13, 0, 13, 0)
    ;['#af6220', '#ffe790', '#ae5a0b', '#fffca9', '#af600d'].forEach((c, j) => cap.addColorStop(j * 0.25, c))
    g.fillStyle = cap
    g.fillRect(-13, -54, 26, 18)
    const body = g.createRadialGradient(-18, -22, 0, 0, 6, 50)
    colors.forEach((c, j) => body.addColorStop([0, 0.26, 0.59, 0.88, 1][j], c))
    circle(0, 6, 50, body)
    circle(-18, -20, 8, '#fffcebe6')
    circle(-7, -25, 3.6, 'white')
    circle(
      -22,
      4,
      31,
      radial(-22, 4, 31, [
        [0, '#ffb8446a'],
        [1, '#ffba4400'],
      ]),
    )
    for (let j = 0; j < 17; j++)
      circle(39 * Math.cos(j * 0.14), 22 + 12 * Math.sin(j * 0.14), j % 4 ? 1.12 : 2.6, '#ffffd7db')
    g.translate(5, 9)
    if (i !== 1)
      for (let j = 0; j < 6; j++) {
        g.rotate(Math.PI / 3)
        stroke(0, 0, 0, -17, 1.6, '#fff0b4b3')
        stroke(-4, -12, 0, -9, 1.3, '#fff0b4b3')
        stroke(4, -12, 0, -9, 1.3, '#fff0b4b3')
      }
    g.restore()
  })
  circle(
    64,
    192,
    63,
    radial(64, 192, 63, [
      [0, '#ffffff'],
      [0.09, '#ffffffa2'],
      [0.25, '#ffffff57'],
      [0.51, '#ffffff20'],
      [1, '#ffffff00'],
    ]),
  )
  g.save()
  g.translate(192, 192)
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4)
    const len = i % 2 ? 62 : 27
    g.fillStyle = '#fff'
    g.beginPath()
    g.moveTo(-7, 0)
    g.quadraticCurveTo(-2, -6, 0, -len)
    g.quadraticCurveTo(2, -6, 7, 0)
    g.fill()
  }
  g.restore()
  circle(
    320,
    192,
    56,
    radial(320, 192, 56, [
      [0, 'white'],
      [0.67, 'white'],
      [1, '#ffffff00'],
    ]),
  )
  circle(
    448,
    192,
    61,
    radial(448, 192, 61, [
      [0, 'white'],
      [0.33, '#ffffffee'],
      [1, '#ffffff00'],
    ]),
  )
  return atlas
}
