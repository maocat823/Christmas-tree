import {
  WebGLRenderer,
  Scene,
  Camera,
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  CanvasTexture,
  ShaderMaterial,
  AdditiveBlending,
  NormalBlending,
  LinearFilter,
} from 'three'
import { ornaments } from './sprites.js'

const TAU = 2 * Math.PI
const clamp = (n) => Math.max(0, Math.min(1, n))
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
// The same angle, tilt and perspective are used for the clickable paper prints.
export function project(x, y, z, sin, cos) {
  const depth = z * cos - x * sin,
    scale = 1 / (1 - 0.18 * depth)
  return [(x * cos + z * sin) * scale, 0.46 + (y - 0.46 - 0.074 * depth) * scale, depth, scale]
}

// Adaptation of getTreePosition, Foliage and FairyLights from the reference.
// Each point has a position on the fir and a second position in a spiral galaxy.
function points(lite) {
  const rand = random(122424),
    between = (lo, hi) => lo + (hi - lo) * rand()
  const solid = [],
    glow = []
  function put(set, a, r, y, kind, size, color, phase = 0, tilt = 0) {
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    const d = Math.sqrt(rand()),
      angle = d * 11 + (Math.floor(rand() * 3) * TAU) / 3 + between(-0.24, 0.24)
    const orbit = d * between(0.84, 1.12)
    set.push({
      x,
      y,
      z,
      kind,
      size,
      color,
      phase,
      tilt,
      dx: orbit * Math.cos(angle),
      dy: orbit * Math.sin(angle) * 0.68,
      dz: rand() - 0.5,
    })
  }
  const depth = (h) => 0.39 * Math.pow(clamp(1 - h), 0.87) + 0.007
  const leaves = [
    [0.016, 0.114, 0.101],
    [0.012, 0.174, 0.127],
    [0.052, 0.258, 0.168],
    [0.11, 0.34, 0.21],
    [0.21, 0.44, 0.3],
    [0.3, 0.51, 0.37],
  ]
  const gold = [1, 0.63, 0.18],
    white = [1, 0.94, 0.65]
  // Volumetric core and overlapping downward-sweeping boughs.
  for (let i = 0; i < (lite ? 1900 : 5200); i++) {
    const y = 1 - Math.sqrt(rand()),
      theta = rand() * TAU
    put(
      solid,
      theta,
      depth(y) * Math.sqrt(rand()) * 0.75,
      y,
      0,
      between(0.05, 0.096),
      leaves[i % 3],
      0,
      between(-2.5, 2.5),
    )
  }
  for (let j = 0; j < 19; j++) {
    const f = j / 19,
      n = Math.floor(8 + f * 32)
    for (let k = 0; k < n; k++) {
      const a = (TAU * (k + rand() * 0.37)) / n + j * 2.39,
        yy = 1 - f * 0.968 + between(-0.014, 0.014)
      const width = depth(yy) * between(0.86, 1.05),
        drop = 0.035 + 0.08 * f
      const count = lite ? 11 : Math.floor(19 + f * 31)
      for (let i = 0; i < count; i++) {
        const t = Math.sqrt(rand()),
          y = yy + (0.36 - t) * drop + between(-0.022, 0.018) * (f + 0.54)
        const phi = a + between(-0.12, 0.12),
          r = width * (0.3 + 0.7 * t) * between(0.95, 1.055)
        const index = Math.min(5, Math.floor(t * 2.2 + rand() * 2.7))
        const snow = y > yy - drop * (t - 0.36) && t > 0.74 && rand() < 0.17
        const c = snow ? [0.34, 0.62, 0.59] : leaves[index]
        const size = between(0.029, 0.065) * (0.44 + 0.69 * f)
        put(solid, phi, r, y, 0, size, c, 0, Math.sin(phi) * 1.93 + between(-0.86, 0.86))
      }
    }
  }
  function light(theta, r, y, radius, shade, star = false) {
    const t = rand() * TAU
    put(solid, theta, r, y, 6, radius, white, t)
    put(glow, theta, r + 0.003, y, 4, radius * (star ? 10 : 7), shade, t)
    if (star) put(glow, theta, r + 0.005, y, 5, radius * 6, white, t)
  }
  for (let i = 0; i < (lite ? 440 : 780); i++) {
    const y = 1 - Math.sqrt(rand()),
      r = depth(y) * between(0.84, 1.12) + 0.008
    light(rand() * TAU, r, y, between(0.0038, 0.01), rand() < 0.12 ? [1, 0.18, 0.035] : gold, rand() < 0.21)
  }
  // Gold filament and flecks of light wound around the sprigs.
  const turns = 4.34,
    length = lite ? 1350 : 3800
  for (let i = 0; i < length; i++) {
    const t = i / length,
      a = turns * t * TAU + 0.8,
      y = 0.992 - 0.97 * t
    const r = depth(y) * 1.07 + 0.008
    put(solid, a, r, y, 6, lite ? 0.005 : 0.0027, [1, 0.81, 0.36])
    put(solid, a, r + 0.005, y + 0.009 + 0.007 * Math.sin(4 * a), 6, 0.0021, gold)
    const dy = (rand() + rand() - 1) * 0.046,
      dustSize = between(0.0014, 0.0052)
    put(glow, a, r + between(-0.007, 0.032), y + dy, 6, dustSize, rand() > 0.6 ? white : gold, rand() * TAU)
    if (i % Math.round(length / 270) === 0) light(a, r + 0.007, y, 0.0078, [1, 0.48, 0.075], i % 3 === 0)
  }
  // Stagger the baubles in rings so neighbouring ornaments don't collide.
  for (let k = 0; k < 12; k++) {
    const count = 5 + k * 2
    for (let j = 0; j < count; j++) {
      const theta = (TAU * (j + rand() * 0.35)) / count + 1.719 * k
      const y = 0.926 - k * 0.078 + between(-0.021, 0.021),
        r = depth(y) * between(0.94, 1.055) + 0.009
      const size = between(0.031, 0.063) * (1 - 0.43 * y)
      put(solid, theta, r, y, [1, 1, 1, 2, 2, 3][Math.floor(rand() * 6)], size, [1, 1, 1])
      put(glow, theta, r + 0.01, y + 0.008, 4, size * 1.7, [0.19, 0.091, 0.019], rand() * TAU)
    }
  }
  for (let i = 0; i < (lite ? 800 : 3600); i++) {
    const y = rand(),
      outer = rand() ** 5
    put(
      glow,
      rand() * TAU,
      depth(y) * (1.01 + outer * 0.23) + 0.057 * outer,
      y,
      6,
      between(0.0014, 0.0058),
      [1, 0.74, 0.33],
      rand() * TAU,
    )
  }
  for (let i = 0; i < (lite ? 560 : 1500); i++) {
    const a = rand() * TAU,
      r = 0.419 + 0.025 * Math.sin(2 * a) + (rand() + rand() - 1) * 0.102
    const y = -0.028 - 0.012 * Math.cos(a) + 0.006 * Math.sin(3 * a) + between(-0.008, 0.008)
    put(glow, a, r, y, 6, between(0.0014, 0.0065), gold, rand() * TAU)
    if (i % 7 === 0) light(a, r, y, 0.008, gold, i % 42 === 0)
  }
  return [solid, glow]
}

const vertex = `
uniform vec2 screen, origin, turn;
uniform float scale, ratio, time, progress;
attribute vec3 destination, tint;
attribute vec4 spec;
varying vec3 hue;
varying float tile, tilt, luminous;
void main(){
  tile=spec.x;
  float p=progress, s=turn.x, c=turn.y;
  vec3 formed=vec3(position.x*c + position.z*s,position.y,position.z*c-position.x*s);
  float swirl=p*2.5+time*.031;
  vec2 o=destination.xy;
  vec3 target=vec3(o.x*cos(swirl)-o.y*sin(swirl)*1.47,
                   0.47+o.x*sin(swirl)*.68+o.y*cos(swirl),destination.z);
  vec3 pos=mix(formed,target,p);
  pos.y+=sin(p*3.14159265)*.13*sin(time+destination.x*17.0);
  float perspective=1.0/(1.0-pos.z*.18);
  vec2 xy=vec2(pos.x*perspective,.46+(pos.y-.46-.074*pos.z)*perspective);
  vec2 px=origin+xy*scale*vec2(1.,-1.);
  float front=tile>3.5?.02:0.;
  gl_Position=vec4((px/screen*2.0-1.0)*vec2(1.,-1.),-pos.z-front,1.0);
  float phase=spec.z;
  float flicker=phase==0.?1.:.8+.2*sin(phase*6.0+time*(1.5+phase*.35));
  tilt=tile<.5?spec.w-c*position.x*.5:0.;
  hue=tint;
  if(tile<.5){
    float warm=pow(.5+.5*sin((1.0-position.y)*28.08-atan(formed.x,formed.z)+.6),10.);
    hue*=vec3(.94,1.03,1.02)+warm*vec3(1.6,.62,.12);
    hue=mix(hue,mix(vec3(.19,.79,.8),vec3(1.,.74,.35),step(0.,destination.z)),p);
  }
  float extent=spec.y;
  if(tile<.5) extent=mix(extent,.0014+.003*abs(destination.z),p);
  if(tile>.5 && tile<3.5)extent*=1.-.38*p;
  luminous=flicker*mix(1.,tile<.5?.53:.68,p);
  if(tile>3.5)luminous*=smoothstep(-.16,.025,formed.z)+p*(1.-smoothstep(-.16,.025,formed.z));
  gl_PointSize=max(1.,extent*scale*ratio*perspective*(.7+.3*flicker));
  if(tile<.5 && p>.65)tile=7.;
  if(p>.01)luminous*=mix(1.,1.-smoothstep(.69,.86,px.y/screen.y),p);
}`
const fragment = `
uniform sampler2D atlas;
varying vec3 hue;
varying float tile,tilt,luminous;
void main(){
  vec2 v=gl_PointCoord-.5;
  if(tile<.5){float s=sin(tilt), c=cos(tilt);v=mat2(c,-s,s,c)*v;}
  if(max(abs(v.x),abs(v.y))>.498)discard;
  vec2 uv=(vec2(mod(tile,4.),floor(tile/4.))+v+.5)/vec2(4.,2.);
  vec4 tex=texture2D(atlas,uv);
  if(tex.a*luminous<.013)discard;
  gl_FragColor=vec4(tex.rgb*hue,tex.a*luminous);
}`

function webGL(canvas, context, sprites) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: false })
  const scene = new Scene(),
    camera = new Camera(),
    texture = new CanvasTexture(sprites)
  texture.flipY = false
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  const uniforms = { atlas: { value: texture } }
  for (const name of ['screen', 'origin', 'scale', 'ratio', 'turn', 'progress', 'time'])
    uniforms[name] = { value: 0 }
  points(false).forEach((set, index) => {
    const geo = new BufferGeometry()
    const attr = (name, dim, read) =>
      geo.setAttribute(name, new Float32BufferAttribute(set.flatMap(read), dim))
    attr('position', 3, (v) => [v.x, v.y, v.z])
    attr('destination', 3, (v) => [v.dx, v.dy, v.dz])
    attr('tint', 3, (v) => v.color)
    attr('spec', 4, (v) => [v.kind, v.size, v.phase, v.tilt])
    const material = new ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: !index,
      blending: index ? AdditiveBlending : NormalBlending,
    })
    const layer = new Points(geo, material)
    layer.frustumCulled = false
    layer.renderOrder = index
    scene.add(layer)
  })
  return {
    resize({ width, height, base, size, dpr }) {
      uniforms.screen.value = [width, height]
      uniforms.origin.value = [width / 2, base]
      uniforms.scale.value = size
      uniforms.ratio.value = dpr
      renderer.setSize(Math.round(width * dpr), Math.round(height * dpr), false)
    },
    draw(angle, time, progress) {
      uniforms.turn.value = [Math.sin(angle), Math.cos(angle)]
      uniforms.progress.value = progress
      uniforms.time.value = time
      renderer.render(scene, camera)
    },
  }
}

// Keep the album interactive even in embedded browsers without WebGL 2.
function canvas2d(canvas, sprites) {
  const g = canvas.getContext('2d'),
    [solid, glow] = points(true)
  const cache = new Map()
  for (const v of [...solid, ...glow]) {
    const key = v.kind + '-' + v.color.join()
    if (!cache.has(key)) {
      const tile = document.createElement('canvas')
      tile.width = tile.height = 96
      const c = tile.getContext('2d')
      c.drawImage(sprites, (v.kind % 4) * 128, Math.floor(v.kind / 4) * 128, 128, 128, 0, 0, 96, 96)
      if (v.kind === 0 || v.kind >= 4) {
        c.globalCompositeOperation = 'source-in'
        c.fillStyle = 'rgb(' + v.color.map((x) => Math.round(x * 255)).join(',') + ')'
        c.fillRect(0, 0, 96, 96)
      }
      cache.set(key, tile)
    }
    v.image = cache.get(key)
  }
  let box
  return {
    resize(dims) {
      box = dims
      const density = Math.min(1.5, box.dpr)
      canvas.width = box.width * density
      canvas.height = box.height * density
      g.scale(density, density)
    },
    draw(angle, time, p) {
      const { width, height, size, base } = box,
        s = Math.sin(angle),
        c = Math.cos(angle)
      g.clearRect(0, 0, width, height)
      function paint(v) {
        const [x, y, z, scale] = project(v.x, v.y, v.z, s, c)
        if (z < -0.02 && p < 0.25) return
        const a = width / 2 + size * (x * (1 - p) + v.dx * p),
          b = base - size * (y * (1 - p) + (0.47 + v.dy) * p)
        const d = Math.max(1, size * v.size * scale * (1 - p * (v.kind === 0 ? 0.94 : 0.25)))
        g.globalAlpha = (v.phase ? 0.76 + 0.24 * Math.sin(time * 2 + v.phase) : 1) * (1 - p * 0.3)
        if (v.kind === 0 && p > 0.6) {
          g.fillStyle = v.dz > 0 ? '#eec479' : '#57bbba'
          g.fillRect(a, b, 1.2, 1.2)
        } else g.drawImage(v.image, a - d / 2, b - d / 2, d, d)
      }
      g.globalCompositeOperation = 'source-over'
      solid.forEach(paint)
      g.globalCompositeOperation = 'lighter'
      glow.forEach(paint)
    },
  }
}
export function createTree(canvas) {
  const sprites = ornaments(),
    context = canvas.getContext('webgl2', { alpha: true, antialias: false })
  return context ? webGL(canvas, context, sprites) : canvas2d(canvas, sprites)
}
