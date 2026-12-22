import { renderCandleWebgl } from './drawCandleWebgl'

// A free flame. Each rising sheet of hot gas has its own centreline and
// lifetime. Only the blue foot is anchored to the gaze point.
const W = 80
const H = 136
const clamp = (x: number) => Math.max(0, Math.min(1, x))
function ramp(x: number) {
  const u = clamp(x)
  return u * u * (3 - 2 * u)
}
function bell(x: number) { return Math.exp(-x * x) }

const air = Float32Array.from({ length: 512 }, (_, i) => {
  const v = Math.sin(i * 17.124 + 2.519) * 44287.477
  return (v - Math.floor(v)) * 2 - 1
})

function wind(t: number) {
  const i = Math.floor(t), u = t - i, v = 1 - u
  return (air[(i - 1) & 511] * v ** 3 + air[i & 511] * (4 - 6 * u * u + 3 * u ** 3)
    + air[(i + 1) & 511] * (4 - 6 * v * v + 3 * v ** 3) + air[(i + 2) & 511] * u ** 3) / 6
}

// A two-dimensional field in coordinates that rise with the vapour.
function swirl(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = ramp(x - i), v = ramp(y - j)
  const n = i + 31 * j
  return (air[n & 511] * (1 - u) + air[(n + 1) & 511] * u) * (1 - v)
    + (air[(n + 31) & 511] * (1 - u) + air[(n + 32) & 511] * u) * v
}

function fuel(t: number) {
  return .8 * wind(t * 1.22 + 33) + .45 * wind(t * 2.3 + 7) + .2 * wind(t * 6.7 + 102)
}

export function paintCandle(frame: ImageData, time: number, visibility = 1) {
  const { width, height, data } = frame
  data.fill(0)
  if (visibility <= 0) return
  const size = W / width
  const breath = fuel(time)
  const draft = wind(time * .79 + 81)
  const flutter = wind(time * 5.4 + 59)
  const gust = ramp((Math.abs(draft) - .06) / .54)
  const length = (101 + 17 * breath + 9 * flutter - 8 * gust) * (.35 + .65 * visibility)
  const power = (.90 + .22 * breath + .08 * flutter) * (.4 + .6 * visibility)
  const pressure = .51 + .49 * visibility
  const flow = 3.25 * time + .34 * wind(time * 1.55 + 31)
  const fork = wind(time * 2.05 + 21)
  const leftHeight = .58 + .25 * fork + .15 * wind(time * 3.28 + 54)
  const rightHeight = .59 - .26 * fork + .16 * wind(time * 3.08 + 78)
  const split = ramp((wind(time * 1.33 + 93) + .37) / .7)
  const updraft = wind(time * 3.84 + 18)
  const throat = .55 + .13 * updraft
  const rootWidth = 1 + .13 * wind(time * 2.5 + 107)
  const rootTilt = .7 * wind(time * 3.1 + 7)

  for (let row = height - 1; row >= 0; row--) {
    const y = (height - row - .5) * H / height
    const h = y / length
    if (h >= 1.05) break
    // Disturbances reach the tip later than the base. The shorter side
    // plumes peel off the main column as the hotter centre accelerates.
    const t = time - .49 * h
    const gustX = wind(t * 2.42 + 117)
    const roll = wind(t * 5.9 + 71)
    const curl = wind(t * 9.13 + 1)
    const v = h * 5.1 - flow
    const rise = ramp((h - .08) / .56)
    const tilt = 18 * draft * h * h + rise * (10 * gustX + (7 + gust * 5) * roll + 3 * curl)
    const axis = pressure * 21 * Math.tanh(tilt / 21)
    const lift = ramp((h - .085) / .27)
    const airGap = ramp(h / .095)
    const glow = (1 - ramp((h - .78) / .24)) * ramp(visibility * (2.24 - h))
    const fuelRadius = 19 * Math.sqrt(1 - Math.exp(-11 * h)) * pressure
    const widthAtBase = fuelRadius * (1 - .19 * ramp(h / .45)) * (rootWidth + (1 - rootWidth) * rise)
    const foot = bell((h - .109) / .094) * ramp(h / .084)
    const waist = 1 + .31 * roll + .14 * curl + .07 * breath
    const span = widthAtBase * Math.max(0, 1 - h) ** .87
    const radius = span * (.98 + rise * (waist - 1)) * (1 - .44 * ramp((h - .27) / .43))
    const reach = (10.4 + (1.6 + 5.5 * split) * rise) * pressure
    const left = -reach * (.66 + .44 * roll - .36 * gustX)
    const right = reach * (.61 - .46 * roll + .35 * gustX)
    const leftWidth = widthAtBase * .48 * ramp((leftHeight - h + .05) / .47)
    const rightWidth = widthAtBase * .47 * ramp((rightHeight - h + .05) / .46)
    const base = Math.min(1, h / .24)
    const drift = ramp((h - .015) / .155)
    const shadow = .30 + .06 * gustX + .076 * roll
    const feather = (.07 + .35 * h) * pressure
    const reachX = h > Math.max(leftHeight, rightHeight) + .12 ? 17 : 31
    const minX = Math.max(0, Math.floor(width / 2 + (axis - reachX) / size))
    const maxX = Math.min(width, Math.ceil(width / 2 + (axis + reachX) / size))

    for (let col = minX; col < maxX; col++) {
      const dx = (col + .5 - width / 2) * size - axis
      const turbulence = swirl(dx * .089 + .5 * roll, v)
      const eddy = swirl(dx * .178 + .9 * turbulence, 2.11 * v + .035 * dx)
      const grain = swirl(dx * .32 + eddy, 4.09 * v + .09 * dx)
      const fold = turbulence * .68 + eddy * .25 + grain * .07
      const x = dx + (1.22 + 5.4 * rise) * fold * base
      const z = h + base * ((.077 + .039 * rise) * fold + .02 * eddy)
      const u = x / (radius + .4)
      const wall = radius - Math.abs(x)
      const shell = ramp(.54 + wall / (1.65 + 6 * feather))
      const oxygen = ramp((h - .008 + drift * (.031 * eddy + .04 * u * rootTilt)) / .075)
      const rim = foot * oxygen * (bell((wall - .61) / 1.45) * (.74 + .24 * eddy * drift)
        + shell * (.13 + .28 * Math.abs(u) + .12 * turbulence))
      const pocket = bell((u + (.41 * fold + .24 * roll) * drift) / (.57 + .13 * gustX))
        * (1 - ramp((z - shadow + .01) / .16))
      const dark = airGap * pocket * shell * (.45 + .55 * oxygen)
      // Thickness through the centre sheet, then through each curled edge.
      const core = shell * ramp((z - .084) / .23) * (1 - .97 * pocket)
        * Math.sqrt(Math.max(0, 1 - .87 * u * u)) * (1 - ramp((h - .61) / .39))
      const l = (dx - left + 5.4 * fold + .85 * grain) / (leftWidth + 1.1)
      const r = (dx - right - 5.9 * fold + .66 * grain) / (rightWidth + 1.2)
      const tongues = lift * (.35 + .65 * split) * (
        bell(l * 1.36) * ramp((leftHeight - z) / .26) * ramp(.87 + 1.42 * fold) +
        bell(r * 1.43) * ramp((rightHeight - z) / .24) * ramp(.86 - 1.4 * fold)
      )
      const filament = bell((u + fold - .46 * roll) / .29)
      const heat = Math.max(0, power * (core * (.96 + .58 * filament + .85 * fold + .29 * eddy)
        + tongues * (.49 + .54 * Math.abs(fold) + .16 * curl)))
      const halo = .36 * lift * bell(wall / 3.3) * (1 - ramp((h - throat) / .45))
      const red = 1 - Math.exp(-heat * 8.4)
      const alpha = Math.min(1, rim + .48 * dark + halo + red)
      if (alpha * glow < .003) continue
      const j = (row * width + col) * 4
      data[j] = (255 * (red + halo) + 61 * rim + 19 * dark) / alpha
      data[j + 1] = (255 * (1 - Math.exp(-heat * 2.86)) + 67 * halo + 142 * rim + 17 * dark) / alpha
      data[j + 2] = (250 * (1 - Math.exp(-heat * heat * 1.28)) + 281 * rim + 32 * dark) / alpha
      data[j + 3] = 255 * alpha * glow * ramp((W / 2 - Math.abs(dx + axis) - 1) / 6)
    }
  }
}

let buffer: { context: CanvasRenderingContext2D; frame: ImageData } | undefined

export function drawCandle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  scale = 1,
  visibility = 1,
  daylight = false,
  gpuSize?: number,
) {
  if (visibility <= 0) return
  const targetSize = gpuSize ?? Math.max(120, 210 * scale)
  const webgl = renderCandleWebgl(targetSize, time, visibility, daylight)
  if (webgl) {
    ctx.save()
    ctx.translate(x, y)
    const radius = targetSize * 0.72
    const breath = 0.92 + 0.08 * Math.sin(time * 1.4)
    const glow = ctx.createRadialGradient(0, -targetSize * 0.04, 0, 0, -targetSize * 0.04, radius)
    glow.addColorStop(0, daylight ? 'rgba(220, 120, 24, 0.36)' : 'rgba(255, 206, 108, 0.52)')
    glow.addColorStop(0.32, daylight ? 'rgba(235, 148, 42, 0.18)' : 'rgba(255, 146, 38, 0.24)')
    glow.addColorStop(0.64, daylight ? 'rgba(215, 118, 22, 0.06)' : 'rgba(210, 88, 16, 0.08)')
    glow.addColorStop(1, 'rgba(180, 72, 10, 0)')
    ctx.globalAlpha *= Math.min(1, breath * Math.pow(visibility, 0.7))
    ctx.fillStyle = glow
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
    ctx.restore()

    ctx.save()
    ctx.drawImage(webgl, x - targetSize / 2, y - targetSize / 2, targetSize, targetSize)
    ctx.restore()
    return
  }

  if (!buffer) {
    const canvas = document.createElement('canvas')
    canvas.width = W * 2
    canvas.height = H * 2
    const context = canvas.getContext('2d')
    if (!context) return
    buffer = { context, frame: context.createImageData(canvas.width, canvas.height) }
  }
  paintCandle(buffer.frame, time, visibility)
  buffer.context.putImageData(buffer.frame, 0, 0)
  ctx.save()
  ctx.translate(x, y + 18 * scale)
  ctx.scale(scale, scale)
  const power = .82 + .21 * fuel(time - .09)
  const offset = 4 * wind(time * 1.9 + 15.5)
  ctx.save()
  ctx.globalAlpha *= Math.min(1, power * visibility ** .63)
  ctx.translate(offset, -49 * (.32 + .68 * visibility))
  ctx.scale(1, 1.27)
  const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, 115)
  aura.addColorStop(0, '#ffdf8eed')
  aura.addColorStop(.14, '#ffbe55aa')
  aura.addColorStop(.33, '#ff96244e')
  aura.addColorStop(.6, '#ff72101f')
  aura.addColorStop(1, '#ff5c0000')
  ctx.fillStyle = aura
  ctx.fillRect(-115, -115, 230, 230)
  ctx.restore()
  ctx.drawImage(buffer.context.canvas, -W / 2, -H, W, H)
  ctx.restore()
}
