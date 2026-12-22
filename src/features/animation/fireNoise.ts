// A tile of smoothly interpolated turbulence. Build the octaves once, then
// advect coordinates through them instead of evaluating fBm per pixel per frame.
let tile: Float32Array
function makeTile() {
  const values = new Float32Array(256 * 256)
  let seed = 9327
  for (let step = 32, amp = 1; step >= 2; step /= 2, amp *= .54) {
    const cols = 256 / step
    const grid = new Float32Array(cols * cols)
    for (let i = 0; i < grid.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      grid[i] = (seed / 2147483648 - 1) * amp
    }
    for (let row = 0; row < 256; row++) {
      const sy = smooth((row % step) / step)
      const top = Math.floor(row / step) * cols
      const bottom = (top + cols) % grid.length
      for (let col = 0; col < 256; col++) {
        const sx = smooth((col % step) / step)
        const l = Math.floor(col / step)
        const r = (l + 1) % cols
        values[row * 256 + col] +=
          (grid[top + l] * (1 - sx) + grid[top + r] * sx) * (1 - sy) +
          (grid[bottom + l] * (1 - sx) + grid[bottom + r] * sx) * sy
      }
    }
  }
  return values
}

export function sample(x: number, y: number, field = tile ??= makeTile()) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const a = ix & 255, b = (ix + 1) & 255
  const c = (iy & 255) << 8, d = ((iy + 1) & 255) << 8
  const u = x - ix, v = y - iy
  return (field[c+a] * (1-u) + field[c+b] * u) * (1-v)
       + (field[d+a] * (1-u) + field[d+b] * u) * v
}

export function clamp(x: number) {
  return x <= 0 ? 0 : x >= 1 ? 1 : x
}

export function smooth(x: number) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}

// Native byte order, shared by ImageData and the palette even on big-endian hosts.
export function palette(stops: number[][]) {
  const rgba = new Uint8ClampedArray(256 * 4)
  for (let i = 0; i < 256; i++) {
    const f = i / 255 * (stops.length - 1)
    const a = Math.min(stops.length - 2, Math.floor(f))
    for (let ch = 0; ch < 4; ch++) {
      rgba[4*i + ch] = stops[a][ch] + (f - a) * (stops[a+1][ch] - stops[a][ch])
    }
  }
  return new Uint32Array(rgba.buffer)
}

export function ink(table: Uint32Array, power: number) {
  return table[(255 * clamp(power)) | 0]
}
