import { ink, palette, sample, smooth } from './fireNoise'
import { heliosSurface, prepareCurrents } from './drawHelios'

// The two stars share a spherical projection, but the metal and gas have
// separate transport fields and emission spectra.
const surface = palette([
  [73, 14, 4, 255], [147, 25, 3, 255], [199, 42, 2, 255], [230, 69, 3, 255],
  [247, 94, 5, 255], [255, 131, 9, 255], [255, 167, 21, 255], [255, 205, 58, 255],
  [255, 228, 110, 255], [255, 248, 187, 255], [255, 255, 238, 255],
])
const flame = palette([
  [181, 37, 1, 0], [222, 41, 0, 27], [244, 51, 1, 67], [255, 69, 0, 137],
  [255, 103, 1, 200], [255, 144, 5, 241], [255, 194, 35, 255], [255, 228, 95, 255],
  [255, 250, 190, 255], [255, 255, 234, 255],
])
const vapour = palette([
  [42, 123, 136, 0], [42, 166, 154, 32], [85, 188, 182, 67],
  [200, 170, 99, 120], [247, 165, 52, 176], [255, 202, 88, 221],
  [255, 232, 157, 252], [255, 248, 210, 255], [255, 255, 242, 255],
])

const span = 3.56
const limb = .925
const projections = new WeakMap<ImageData, Float32Array>()
function projection(frame: ImageData) {
  let map = projections.get(frame)
  if (map) return map
  const n = frame.width
  map = new Float32Array(2 * n * n)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = ((i + .5) / n - .5) * span
      const y = ((j + .5) / n - .5) * span
      const k = 2 * (j * n + i)
      const r = Math.sqrt(x * x + y * y)
      map[k] = r
      // The atmosphere wraps around four turbulence tiles. Store the
      // cosine of the viewing angle for the optically thick surface.
      map[k + 1] = r < limb ? Math.sqrt(1 - r * r) : Math.atan2(y, x) * (512 / Math.PI) + 512
    }
  }
  projections.set(frame, map)
  return map
}

// Warm centres and cool seams on a periodic sheet of convection cells.
// The distance to the second closest centre determines the dark lanes.
let granules: Float32Array
function makeGranules() {
  const texture = new Float32Array(256 * 256)
  const seeds = Float32Array.from({ length: 2048 }, (_, i) => {
    const a = Math.sin(i * 42.613 + 11) * 17541
    return .09 + .82 * (a - Math.floor(a))
  })
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      let nearest = 8, next = 8
      for (let j = (y >> 3) - 1; j <= (y >> 3) + 1; j++) {
        for (let i = (x >> 3) - 1; i <= (x >> 3) + 1; i++) {
          const index = ((j & 31) * 32 + (i & 31)) * 2
          const dx = x / 8 - i - seeds[index]
          const dy = y / 8 - j - seeds[index + 1]
          const dist = dx * dx + dy * dy
          if (dist < nearest) { next = nearest; nearest = dist }
          else if (dist < next) next = dist
        }
      }
      texture[y * 256 + x] = .95 * smooth(4 * (next - nearest)) - .63 - .46 * nearest
    }
  }
  return texture
}

// Hot convection cells with darker boundaries, seen through a layer of
// fine strands that shear with latitude. Less detail survives at the limb.
function photosphere(x: number, y: number, r: number, z: number, t: number, shear: number, rim: number) {
  const lens = 234 / (1.27 + z)
  const u = x * lens - t * 4 + shear * y * y, v = y * lens
  const drift = sample(u * .64 - t * 2, v * .64 + t * 3)
  const curl = sample(u + 21 * drift + t * 5, v - 11 * drift - t * 2)
  const a = u + 19 * curl + 11 * drift, b = v - 13 * curl + t * 3
  const cell = sample(a * 2.3 - t * 9, b * 2.3 + t * 4)
  const dust = sample(a * 6 - 8 * cell + t * 7, b * 6 - t * 19)
  const grain = sample(u * 2.44 + 7 * curl + 7 * drift, v * 2.44 + 6 * curl - 7 * drift - t * 2, granules)
  const filament = 1 - smooth(Math.abs(cell + .22 * dust) * 4.6)
  const spot = smooth((-curl - .18 * cell - .85) * 4.2)
  const field = 1 - smooth(Math.abs(curl + .22 * cell + .098 * dust - .2) * 6)
  const detail = .09 * cell + .061 * dust + .137 * grain + .194 * filament - .195 * spot + .126 * field
  const heat = .212 + .314 * z + .149 * curl + .097 * drift + (.36 + .64 * z) * detail
  const light = heat + .186 * (1 - smooth(r * 1.68))
    + rim * .494 + .08 / (1 + 295 * (1 - r) * (1 - r))
  const focus = smooth((r - .03) * 6.3)
  return ink(surface, 1 - focus + focus * light)
}

// A group of field lines lifts off the limb and falls back at a second
// footpoint. Vary the height, lean and lifetime independently for each region.
const loops = Array.from({ length: 8 }, () => ({ axis: 0, invWidth: 0, invHeight: 0, lean: 0, heat: 0 }))
function liftLoops(t: number, metal: boolean) {
  for (let i = 0; i < loops.length; i++) {
    const phase = i * 2.41 + t * (.35 + .12 * Math.sin(i * 7.6))
    const lift = .5 + .5 * Math.sin(phase)
    const loop = loops[i]
    loop.axis = 128 * i + 64 + 8 * Math.sin(i * 39 + .6 * phase)
    loop.invWidth = 1 / (17 + 7 * lift + 9 * Math.cos(1.61 * phase))
    loop.invHeight = 1 / ((metal ? .27 : .33) * (.27 + .73 * lift) * (.9 + .22 * Math.sin(phase * .6 + i)))
    loop.lean = 45 * Math.cos(phase * .8 + i)
    loop.heat = smooth((lift - .63) * 2.6) * (metal ? .31 : .41)
  }
}

function atmosphere(a: number, h: number, t: number) {
  const flux = sample(.5 * a + t * 4, 37 + t * 3.8 - 21 * h)
  const curl = sample(a + 22 * flux, 118 + t * 12 - 98 * h)
  const u = a + 15 * curl + 11 * flux
  const jet = sample(u * 2.5 - t * 10, 85 + t * 17 - 115 * h)
  const thread = sample(u * 6 + 12 * jet, 68 - h * 173 + t * 23)
  // Eight regions of 128 angular samples. The last sample can round to 1024.
  const loop = loops[Math.min(loops.length - 1, a >> 7)]
  let arc = 0
  if (loop.heat > 0) {
    const dx = (a - loop.axis + h * loop.lean + 7 * flux + 4 * curl) * loop.invWidth
    const dy = (h + .054 * curl + .016 * jet) * loop.invHeight
    const shell = dx * dx + dy * dy
    if (shell < 1.7) {
      const ridge = 1 - smooth(Math.abs(shell - .86 + .06 * thread) * 4)
      const silk = sample(144 * shell + 13 * jet, dx * 29 - 22 * t)
      const plasma = .52 + .48 * jet + .33 * curl - .23 * dx
      arc = loop.heat * (.29 + .4 * ridge + .55 * silk) * plasma * (1 - smooth((shell - 1) * 1.5))
        * (1 - smooth((Math.abs(a - loop.axis) - 43) / 12))
    }
  }
  const cloud = .316 + .185 * flux + .15 * curl + .139 * jet + .131 * thread
  const heat = cloud / (1 + 10 * h * h + 1.98 * h) + .381 / (1 + 37 * h + 130 * h * h)
  return (heat + arc) * (1 - smooth((h - .4) * 3.5))
}

export function paintStar(frame: ImageData, out: Uint32Array, t: number, metal: boolean) {
  if (metal) prepareCurrents()
  else granules ??= makeGranules()
  const wind = metal ? t * .69 + 76 : t
  // Bound differential rotation so the texture never winds into parallel stripes.
  const shear = Math.sin(t * .146) * 12
  const current = .934 + .168 * Math.sin(.21 * t)
  const torque = .49 * Math.sin(.14 * t + .88)
  liftLoops(wind, metal)
  const map = projection(frame)
  const n = frame.width
  const outer = metal ? vapour : flame
  for (let row = 0; row < n; row++) {
    const y = ((row + .5) / n - .5) * span
    for (let col = 0; col < n; col++) {
      const i = row * n + col
      const r = map[2 * i]
      const v = map[2 * i + 1]
      if (r >= 1) {
        out[i] = r < 1.69 ? ink(outer, atmosphere(v, r - 1, wind)) : 0
        continue
      }
      // The near side of a prominence also veils a strip of the disc.
      const z = r < limb ? v : Math.sqrt(1 - r * r)
      const rim = r < limb ? 0 : atmosphere(v, (1 - r) * .56, wind) * smooth((r - limb) / (1 - limb))
      const x = ((col + .5) / n - .5) * span
      out[i] = metal ? heliosSurface(x, y, r, z, t, current, torque, rim) : photosphere(x, y, r, z, t, shear, rim)
    }
  }
}
