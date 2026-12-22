import type { FireStyle } from '@/entities/session'
import { paintStar } from './drawStar'
import { clamp, ink, palette, sample, smooth } from './fireNoise'

export type FireField = Exclude<FireStyle, 'candle'>

const blaze = palette([
  [216, 42, 0, 0], [241, 54, 0, 35], [255, 62, 0, 122], [255, 85, 1, 213],
  [255, 129, 2, 250], [255, 171, 12, 255], [255, 213, 59, 255], [255, 239, 149, 255],
  [255, 255, 233, 255],
])
const plasma = palette([
  [2, 102, 139, 0], [0, 104, 144, 55], [0, 154, 181, 146], [10, 213, 221, 219],
  [92, 246, 234, 246], [181, 255, 243, 255], [255, 255, 235, 255],
])

// Interpolate the two colour ramps where the ribbons cross.
const braidColors = Array.from({ length: 32 }, (_, i) => {
  const blue = new Uint8ClampedArray(plasma.buffer)
  const blend = new Uint8ClampedArray(blaze.buffer).map((v, j) => v + (blue[j] - v) * i / 31)
  return new Uint32Array(blend.buffer)
})

// The tiny bindu corona uses its own short, seamless loop.
function corona(x: number, y: number, r: number, t: number, orbit: number) {
  const h = r - 1
  const u = x * (1 - .73 * h), v = y * (1 - .73 * h)
  const eddy = sample(u * 67 - t * 8, v * 67 + orbit * 10)
  const edge = h + .012 * eddy
  if (edge > .84 || edge < -.12) return 0
  const flow = sample(u * 140 + 27 * eddy - t * 12, v * 140 + h * 90 - orbit * 30)
  const strands = sample(u * 370 + 15 * flow + t * 19, v * 370 - h * 138 + orbit * 33)
  const filaments = 1 - smooth(Math.abs(flow + .21 * strands) * 3.6)
  const flare = .44 + .36 * eddy + .19 * strands + .31 * filaments
  const power = (.27 + .6 * flare) / (1 + 11 * edge * edge + 2.6 * Math.max(0, edge))
  return ink(blaze, (power + .44 * (1 - smooth(edge * 17))) * (1 - smooth((edge - .42) * 2.5)))
}

// A broad bed of coals feeding several rising sheets, or a pair of hot and
// cool ribbons entwining in a single updraft.
function rising(out: Uint32Array, n: number, t: number, spire: boolean) {
  for (let row = 0; row < n; row++) {
    const h = (.835 - (row + .5) / n) / .8
    const lift = smooth(h * 4)
    const fade = smooth((h + .13) * 21) * smooth((1 - h) * 7)
    const sway = .09 * Math.sin(h * 7 - t * 2.2) * h + .06 * Math.sin(t * 1.25 + h * 4) * h
    const phase = h * 8 - t * 1.7
    const braid = .155 * Math.sin(phase) * Math.sin(h * Math.PI)
    const front = Math.cos(phase)
    for (let col = 0; col < n; col++) {
      const i = row * n + col
      const x = ((col + .5) / n - .5) * 2
      if (!fade || Math.abs(x) > .94) { out[i] = 0; continue }
      const a = sample(95 * x - t * 11, 88 * h - t * 42)
      const b = sample(159 * x + a * 19 + 52, 120 * h - t * 72 + a * 16)
      const fine = sample(270 * x + b * 16, 280 * h - t * 113)
      const drift = (.16 * a + .09 * b + .023 * fine) * (.28 + .72 * lift)
      let color = blaze
      let heat: number
      if (spire) {
        const u = x - sway + .38 * drift
        const width = .026 + .235 * (1 - h) * (.7 + .39 * lift)
        const warm = Math.abs(u + braid + .02 * b) / width
        const cool = Math.abs(u - braid + .04 * a) / (width * 1.23)
        const gold = 1.32 - warm - h * .64 + .13 * front + .14 * b
        const blue = 1.15 - cool - .46 * h - .16 * front - .1 * a
        heat = (Math.max(gold, blue) + .05 * fine + .23 * clamp(Math.min(gold, blue)))
          * smooth((h + .064 - 1.6 * x * x + .025 * b) * 12)
        color = braidColors[Math.round(31 * smooth(.5 + (blue - gold) * .9))]
      } else {
        const u = x + drift - sway
        const center = 1.35 - 1.5 * h - Math.abs(u) * 2.45
        const left = 1.02 - 1.65 * h - Math.abs(u + .38 - .2 * h + .05 * b) * 3.8
        const right = 1.07 - 1.52 * h - Math.abs(u - .39 + .21 * h + .04 * a) * 3.4
        heat = Math.max(center, left, right) + .22 * a + .17 * b + .105 * fine
        const coal = sample(x * 420, h * 480 - t * 6)
        const bed = h + .064 - .16 * x * x + .035 * coal
        heat -= (1 - smooth(h * 6)) * (.49 + .36 * coal)
        heat *= smooth(bed * 12)
      }
      out[i] = ink(color, heat * fade * smooth((.94 - Math.abs(x)) * 9))
    }
  }
}

export function paintFire(frame: ImageData, style: FireField | 'corona', time: number) {
  const out = new Uint32Array(frame.data.buffer, frame.data.byteOffset, frame.width * frame.height)
  if (style === 'helios' || style === 'sun') return paintStar(frame, out, time * .68, style === 'helios')
  const n = frame.width
  if (style === 'bonfire' || style === 'spire') {
    rising(out, n, time, style === 'spire')
    return
  }
  const span = 3.72
  const t = Math.cos(time) * .62
  const orbit = Math.sin(time) * .62
  for (let row = 0; row < n; row++) {
    const y = ((row + .5) / n - .5) * span
    for (let col = 0; col < n; col++) {
      const x = ((col + .5) / n - .5) * span
      const r2 = x * x + y * y
      out[row * n + col] = r2 < 3.4 ? corona(x, y, Math.sqrt(r2), t, orbit) : 0
    }
  }
}
