import { ink, palette, sample, smooth } from './fireNoise'

// The cold skin is almost blue-black. Copper, electrum and white light
// emerge at successively hotter folds in the current.
const metal = palette([
  [11, 29, 34, 255], [22, 60, 66, 255], [71, 71, 51, 255], [141, 73, 24, 255],
  [188, 99, 27, 255], [235, 141, 42, 255], [255, 191, 80, 255],
  [255, 225, 148, 255], [255, 244, 194, 255], [255, 253, 225, 255], [255, 255, 246, 255],
])
// Integrate a steady curl field once to stretch the texture into streamlines.
// Store the displacement, not the final colour, so heat can still move along it.
let driftX: Float32Array, driftY: Float32Array
export function prepareCurrents() {
  if (driftX) return
  driftX = new Float32Array(256 * 256)
  driftY = new Float32Array(256 * 256)
  const wave = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i * Math.PI / 2048))
  const sin = (phase: number) => wave[Math.floor(phase * 16) & 4095]
  for (let j = 0; j < 256; j++) {
    for (let i = 0; i < 256; i++) {
      let x = i, y = j
      for (let k = 0; k < 9; k++) {
        const a = sin(2 * x - 3 * y)
        const b = sin(5 * x + 4 * y + 45)
        x += 3.4 * sin(y * 2 + 81) + 1.9 * a - b
        y += 2.9 * sin(x * 3) + 1.27 * a + 1.25 * b
      }
      driftX[256 * j + i] = x - i
      driftY[256 * j + i] = y - j
    }
  }
}

// Flows of different depths deflect the light from the hotter core.
export function heliosSurface(x: number, y: number, r: number, z: number, t: number, current: number, torque: number, glow: number) {
  const lens = 248 / (z + 1.23)
  const twist = torque * (1 - r)
  const a = (x + y * twist) * lens + t * 1.8
  const b = (y - x * twist) * lens - t * 1.5
  const basin = sample(a * .69 - t * 4, b * .69 + t * 4)
  const tide = sample(a * .53 + t * 3.5, b * .53 - t * 5.6)
  const u = a + 5 * basin, v = b - 4 * tide - 3 * basin
  const p = u + current * sample(u, v, driftX), q = v + current * sample(u, v, driftY)
  const curl = sample(p - t * 3.2, q + t * 4.7)
  const fold = sample(1.8 * p + 8 * curl + t * 5, 1.8 * q - 10 * curl - t * 6)
  const grain = sample(5 * a - 7 * fold + t * 7, 5 * b + 9 * curl)
  const skin = sample(3.7 * p + 11 * fold - t * 9, 3.7 * q - 9 * fold + t * 6)
  const vein = 1 - smooth(Math.abs(fold + .13 * skin) * 3.8)
  const streak = 1 - smooth(Math.abs(curl + .13 * fold + .028 * grain) * 11)
  const heat = .13 + .34 * z + .111 * basin + .253 * curl + .065 * tide
    + .032 * grain + .091 * fold + (.161 * vein + .18 * streak + .06 * skin) * (.46 + .54 * z)
  const rim = .548 * glow + .126 / (1 + 230 * (1 - r) * (1 - r))
  const focus = 1 - smooth((r - .03) * 3.15)
  return ink(metal, focus + (1 - focus) * (heat + rim + .148 * (1 - r) * (1 - r)))
}
