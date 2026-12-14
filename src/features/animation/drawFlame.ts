/** Trataka candle. All distances are in local units and time is in seconds. */
const WIDTH = 80
const HEIGHT = 136

// Place the pattern's crossing inside the blue base, just below the gold core.
const BASE_DROP = 18

// Reserve headroom for the tallest flicker in short previews.
export function fitFlameScale(scale: number, spaceAbove: number) {
  return Math.min(scale, spaceAbove / HEIGHT)
}

function flameStretch(visibility: number) {
  return .58 + .42 * visibility
}

function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

function bell(t: number) {
  return Math.exp(-t * t)
}

function sample(i: number) {
  const n = Math.sin(i * 127.1 + 17.7) * 43758.5453
  return 2 * (n - Math.floor(n)) - 1
}

// A cubic B-spline carries velocity and acceleration through each sample.
function air(t: number) {
  const i = Math.floor(t)
  const u = t - i
  const v = 1 - u
  return (sample(i - 1) * v ** 3 + sample(i) * (4 - 6 * u * u + 3 * u ** 3)
    + sample(i + 1) * (4 - 6 * v * v + 3 * v ** 3) + sample(i + 2) * u ** 3) / 6
}

function burn(time: number) {
  return .72 * air(time * .87 + 11) + .28 * air(time * 1.74 + 47)
}

export function flameVisibility(phaseMs: number, eyesClosed: boolean) {
  return eyesClosed ? 1 - smooth(phaseMs / 1600) : smooth(phaseMs / 1900)
}

/** Render a translucent sheet of burning vapour, one cross-section at a time. */
export function paintFlame(frame: ImageData, time: number, visibility = 1) {
  const { width, height, data } = frame
  const step = WIDTH / width
  const draft = air(time * 1.17)
  const flutter = air(time * 4.8 + 71)
  const fuel = burn(time)
  const length = (109 + 8 * fuel + 4 * air(time * 2.1 + 20) + 1.5 * flutter - 4 * draft * draft)
    * flameStretch(visibility)
  const heat = (.97 + .32 * fuel + .04 * air(time * 3.7) + .015 * air(time * 8))
    * (.45 + .55 * visibility)
  data.fill(0)

  for (let row = 0; row < height; row++) {
    const h = (height - row - .5) * HEIGHT / height / length
    if (h <= 0 || h >= 1) continue

    // A disturbance at the foot is carried upwards. The base stays anchored,
    // while the thinner plume bends and stretches with a slight delay.
    const t = time - h * .43
    const bend = 13 * air(t * 1.17) + 5 * air(t * 2.83 + 4) + 1.6 * air(t * 5.5 + 32)
    const center = h * h * bend + 2.1 * h * Math.sin(11 * h - 6 * time)
    const widthNoise = 1 + .08 * fuel + .032 * air(t * 5.8 + 23) + .044 * h * air(t * 10)
    const radius = 24 * Math.sqrt(1 - Math.exp(-h * 8)) * (1 - h) ** .88 * widthNoise
      * (1 - .36 * smooth((h - .43) / .52)) * (.64 + .36 * visibility)
    const soft = 1.1 + h * h * 1.6
    const blue = bell((h - .085) / .105) * smooth(h / .009)
    const topFade = smooth((1 - h) / .082)
    const plume = heat * (1 - .32 * h * h) * topFade
    const innerHeight = .275 + .024 * air(t * 3.4 + 7)
    const innerShift = .114 * air(t * 2 + 30) + .05 * Math.sin(12 * h - time * 4) + .05
    const goldenWhite = 134 + 118 * bell((h - .43) / .225) - 80 * h * h
    const warm = smooth(h / .21) * topFade
    const intensity = plume * smooth((h - .07) / .235)
    const bloom = .25 * bell((h - .49) / .38) * topFade * smooth(h / .19)
    const first = Math.max(0, Math.floor((center - radius - 13) / step + width / 2))
    const end = Math.min(width, Math.ceil((center + radius + 13) / step + width / 2))

    for (let col = first; col < end; col++) {
      const dx = (col + .5 - width / 2) * step - center
      const depth = radius - Math.abs(dx)
      const edge = smooth(.5 + depth / (2 * soft))
      // The flame wraps around a darker pocket at its base. Looking through
      // the sides of this shell gives two bright rims and a blue lower lip.
      const side = Math.min(1, Math.abs(dx / radius - innerShift))
      const rise = h + .31 * side * side / (.24 + side)
      const ignition = smooth((rise - innerHeight + .12) / .235)
      const gold = edge * warm
      const hot = intensity * ignition * smooth(depth / (soft + 2))
      const core = hot * (1 - .48 * side * side)
      const rim = blue * (.82 * bell(depth / 1.35) + .28 * edge)
      const haze = bloom * bell(depth / 5.4)
      const amber = gold * (.34 + .66 * ignition) + haze
      const pocket = edge * (1 - ignition) * .42 * smooth(h / .07)
      const alpha = Math.min(1, amber + rim + hot + pocket)
      if (alpha < .002) continue

      const i = 4 * (row * width + col)
      data[i] = (255 * (amber + hot) + 58 * rim + 18 * pocket) / alpha
      data[i + 1] = ((101 + 53 * h) * amber + 158 * rim + 169 * core - 87 * haze + 11 * pocket) / alpha
      data[i + 2] = (10 * amber + 255 * rim + goldenWhite * core + 30 * pocket) / alpha
      data[i + 3] = 255 * alpha
    }
  }
}

// Keep the hot inner region small even on high-DPI fullscreen canvases.
let buffer: { ctx: CanvasRenderingContext2D; frame: ImageData } | undefined

export function drawFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  scale = 1,
  visibility = 1,
) {
  if (visibility <= 0) return
  if (!buffer) {
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH * 2
    canvas.height = HEIGHT * 2
    const surface = canvas.getContext('2d')
    if (!surface) return
    buffer = { ctx: surface, frame: surface.createImageData(canvas.width, canvas.height) }
  }
  paintFlame(buffer.frame, time, visibility)
  buffer.ctx.putImageData(buffer.frame, 0, 0)

  ctx.save()
  ctx.translate(x, y + BASE_DROP * scale)
  ctx.scale(scale, scale)
  // The halo follows the flame with a short lag and lingers as it fades.
  const light = .9 + .5 * burn(time - .14)
  ctx.save()
  ctx.translate(0, -46 * flameStretch(visibility))
  ctx.globalAlpha *= Math.min(1, light * Math.sqrt(visibility))
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 138)
  glow.addColorStop(0, 'rgba(255, 178, 51, .56)')
  glow.addColorStop(.18, 'rgba(255, 134, 21, .31)')
  glow.addColorStop(.42, 'rgba(255, 100, 13, .12)')
  glow.addColorStop(1, 'rgba(255, 76, 10, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(0, 0, 138, 0, Math.PI * 2)
  ctx.fill()
  ctx.scale(1, 1.65)
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 54)
  halo.addColorStop(0, 'rgba(255, 191, 70, .38)')
  halo.addColorStop(.35, 'rgba(255, 154, 19, .19)')
  halo.addColorStop(1, 'rgba(255, 84, 7, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(0, 0, 54, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.globalAlpha *= visibility
  ctx.drawImage(buffer.ctx.canvas, -WIDTH / 2, -HEIGHT, WIDTH, HEIGHT)
  ctx.restore()
}
