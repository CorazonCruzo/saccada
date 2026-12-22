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
  return .32 + .68 * visibility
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
  // Ease the change in acceleration as well as brightness at either end.
  const t = Math.max(0, Math.min(1, phaseMs / (eyesClosed ? 1900 : 2000)))
  const fade = t ** 3 * (10 + t * (6 * t - 15))
  return eyesClosed ? 1 - fade : fade
}

// Sample a continuous field in the rising gas. Reusing the lattice keeps the
// small eddies coherent across frames, even if the frame rate changes.
let lattice: Float32Array

function noise(x: number, y: number) {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = smooth(x - i)
  const v = smooth(y - j)
  const a = i & 255
  const b = (i + 1) & 255
  const row = (j & 255) << 8
  const next = ((j + 1) & 255) << 8
  return (lattice[row + a] * (1 - u) + lattice[row + b] * u) * (1 - v)
    + (lattice[next + a] * (1 - u) + lattice[next + b] * u) * v
}

/** Render the cool vapour, luminous gas and surrounding amber glow. */
export function paintFlame(frame: ImageData, time: number, visibility = 1, flowing = false) {
  lattice ??= Float32Array.from({ length: 256 * 256 }, (_, i) => sample(i))
  const { width, height, data } = frame
  const step = WIDTH / width
  const draft = air(time * 1.17)
  const fuel = burn(time)
  // Alternate still air and a passing current, with no periodic flicker.
  const breeze = flowing ? smooth((.74 * air(time * .68 + 173) + .26 * air(time * 1.6 + 3) + .2) / .71) : 0
  const stretch = flameStretch(visibility)
  const length = (109 + 9 * fuel + 5 * air(time * 2.1 + 20)
    + 2.8 * air(time * 5.3 + 71) - 5 * draft * draft) * stretch
  const heat = (.96 + .22 * fuel + .05 * air(time * 3.7)) * (.38 + .62 * visibility)
  const flow = time * (flowing ? 3.64 : 2.58) + .26 * air(time * 1.6 + 33)
  // Stretch only the last part of the plume. A longer tongue draws out
  // into a filament, while a receding one rolls into a softer cap.
  const pull = Math.tanh(1.65 * air(time * 2.8 + 137) + .68 * air(time * 5.7 + 86))
  const reach = Math.min((.12 * pull - .016 + breeze * (.06 * pull + .046)) * visibility, HEIGHT / length - 1)
  const taper = .34 * pull + .36 * air(time * 3.3 + 102)
  // A disturbance gathers at the shoulder before stretching out into the tip.
  // Sample the same parcel of air at successively greater heights.
  const draftTime = time * 4.35 + .32 * air(time * 1.75 + 83)
  const updraft = flowing ? air(draftTime + 47) : 0
  const flick = flowing ? air(time * 8.3 + 112) : 0
  data.fill(0)

  for (let row = 0; row < height; row++) {
    const altitude = (height - row - .5) * HEIGHT / height / length
    if (altitude >= 1 + reach) continue
    const h = altitude - reach * smooth((altitude - .55) / (.45 + reach))

    // The tip follows a gust later than the body. Thin, fast folds ride
    // over the broad sway, leaving the point of attachment undisturbed.
    const t = time - h * .5
    const bend = 13 * air(t * 1.17) + 10 * air(t * 2.43 + 14) + 3 * air(t * 5.5 + 32)
    const twist = air(t * 4.8 + 62)
    // A passing curl first pinches the neck, then bends the escaping tip.
    const tip = smooth((h - .58) / .42) * visibility
    const gust = time - (altitude - .6) * .72
    const ripple = gust * 6.2 + 184
    const curlOffset = tip * (11 * air(gust * 3.6 + 156) + 8 * tip * air(ripple))
    const rising = flowing ? smooth((h - .28) / .65) * visibility : 0
    const wave = flowing ? air(draftTime - h * 2.55 + 47) : 0
    const shear = flowing ? air(draftTime * 1.81 - h * 4.9 + 217) : 0
    const lobe = rising * (wave + .4 * shear)
    const sway = h * (h * bend + 6.8 * twist + 1.3 * air(t * 9.3)) + curlOffset
    const offset = stretch * (flowing
      ? (.79 + .34 * breeze) * sway + (5.1 + 8 * breeze) * lobe + 4 * tip * shear
      : sway)
    const widthNoise = 1 + .08 * fuel + .048 * air(t * 5.8 + 23) + .06 * h * air(t * 10)
    const pinch = 1 + .56 * tip * air(ripple + .42)
    const radius = 24 * Math.sqrt(1 - Math.exp(-h * 8)) * (1 - h) ** (.88 + tip * taper)
      * widthNoise * pinch
      * (flowing ? .91 + .11 * h + (.28 + .33 * breeze) * lobe - .11 * rising * updraft : 1)
      * (1 - .36 * smooth((h - .43) / .52)) * (.57 + .43 * visibility)
    // The strongest drafts should bend back into the plume before it
    // reaches the edge of the texture, even in a long, silent preview.
    const limit = WIDTH / 2 - radius - 13
    const center = flowing && Math.abs(offset) > limit
      ? Math.sign(offset) * (limit + 6 * Math.tanh((Math.abs(offset) - limit) / 6))
      : offset
    const soft = flowing ? .94 + .9 * h * h + 1.55 * tip : 1.15 + h * h * 1.55
    const lift = smooth(h / .15)
    const topFade = smooth((1 - h) / .095)
    const pocketHeight = .255 + .055 * air(t * 3.6 + 7) + (flowing ? .035 - .026 * fuel : 0)
    const shift = .2 * air(t * 2.2 + 30) + .1 * air(t * 5 + 15)
    const hotBand = bell((h - .47) / .34)
    const turn = air(t * 2.9 + 18)
    const hotCenter = .23 * turn + .09 * air(t * 6 + 31)
    const vapor = h * 4.1 - flow
    const drift = h * 7.6 - flow * 1.74
    const trace = h * 12 - flow * 2.45 + 90
    const undertone = .18 * (1 - visibility) + .11 * h * h
    const blueFade = smooth(h / .009)
    const shadowFade = smooth(h / .08)
    const edgeGlow = .26 * hotBand * lift * topFade
    const hotFloor = .5 * hotBand * visibility
    const distortion = lift * (.38 + .62 * smooth((1 - h) / .43))
    const fold = .46 * turn + .31 * twist
    // The sides are lit independently. The leeward edge stays translucent
    // and trails the gas, so the brightest filament can escape off-axis.
    const plume = rising * (.39 * curlOffset / 14 + .38 * wave + .26 * flick)
    const ember = flowing ? .5 + .5 * air(draftTime * 1.17 - h * 3.8 + 43) : 0
    // In a cross-current a thin sheet peels away from just one shoulder.
    const separation = rising * smooth((Math.abs(wave - .46 * shear) - .32) * 2)
    const wisp = Math.sign(.46 * shear - wave) * (radius - .9 + 4.8 * separation)
    const first = Math.max(0, Math.floor((center - radius - 13) / step + width / 2))
    const end = Math.min(width, Math.ceil((center + radius + 13) / step + width / 2))

    for (let col = first; col < end; col++) {
      const dx = (col + .5 - width / 2) * step - center
      // Two rising currents shear past one another. Their slower folds
      // deflect both the silhouette and the finer streaks of hot gas.
      const wind = noise(dx * .082 + turn, vapor + .012 * dx)
      const curl = noise(dx * .16 + wind * .8 + 31, drift - .023 * dx)
      const fine = noise(dx * .33 + 1.3 * curl + wind, trace + .17 * wind)
      const eddy = wind * .64 + curl * .28 + fine * .08
      const rimDrift = flowing ? (wind + .56 * curl) * (1.9 * rising - .52) * lift : 0
      const depth = radius - Math.abs(dx) + distortion * (wind * 1.75 + curl * .73 + fine * .3) + rimDrift
      const haze = edgeGlow * bell(depth / 5.6) * (flowing ? .64 + .18 * wind : 1)
      // On the way out, the tip thins first. A few brighter strands and
      // the blue foot linger. The same currents shape the returning light.
      const opacity = visibility === 1 ? 1 : smooth(visibility * (2.7 - 1.5 * h + .65 * eddy))
      const i = 4 * (row * width + col)
      if (depth < -4 && !separation) {
        if (haze * opacity >= .002) {
          data[i] = 255
          data[i + 1] = 69
          data[i + 2] = 5
          data[i + 3] = 255 * haze * opacity
        }
        continue
      }
      const edge = smooth(.5 + depth / (2 * soft))
      const side = dx / (radius + 1)
      const inner = side - shift - .23 * eddy
      const heightInFlow = h + lift * (.076 * eddy + .026 * curl + .009 * fine + .045 * side * turn)
      const dark = bell(inner / .52) * (1 - smooth((heightInFlow - pocketHeight + .14) / .31))
      const blue = bell((heightInFlow - .085) / .095) * blueFade
      const rim = blue * (.81 * bell(depth / 1.22) + edge * (.21 + .11 * curl + .04 * fine))
      const pocket = edge * dark * .68 * shadowFade

      // The shaded pocket shows through a thin veil of amber. Bright strands
      // can flow around either side of it at different heights.
      const veil = smooth((heightInFlow - .055) / .235) * (1 - .91 * dark)
      const foldDistance = side + .38 * eddy - fold
      const shade = bell((foldDistance - .55 * curl) / .29) * lift
      // A luminous sheet seen through its curved edge has a longer
      // optical path. Let the thinner regions show the surrounding air.
      const thickness = flowing ? smooth(.44 + depth * .17 + .16 * wind + .24 * lobe) : 1
      const ribbon = flowing ? bell((side - plume + .55 * eddy - .3 * shear) / .25) : 0
      const sheet = flowing ? .65 + .35 * thickness - .28 * rising * (1 - ribbon) : 1
      const fringe = separation > 0
        ? separation * bell((dx - wisp - wind) / (1.55 + .39 * curl)) * topFade * .73
        : 0
      const gold = edge * topFade * veil * (1 - .06 * shade) * sheet + fringe
      const strand = bell((side - hotCenter - eddy * .43) / .47)
      const temperature = heat * (.44 + .34 * hotBand + .23 * strand)
        * (1 + .32 * eddy + .14 * curl + .06 * fine - .26 * shade)
      const energy = flowing
        ? temperature * (1 + .18 * ember + .035 * flick - .27 * shade)
          + ribbon * (.10 + .21 * rising) + .17 * lobe
        : temperature
      const opticalDepth = flowing ? thickness * smooth((depth + .8) / 5.8) : smooth(depth / 5)
      const hot = (energy + hotFloor * (1 - energy)) * veil * opticalDepth * topFade + .48 * fringe
      const alpha = Math.min(1, rim + pocket + haze + gold + .8 * hot)
      if (alpha * opacity < .002) continue
      const light = Math.max(0, hot - undertone)
      data[i] = (255 * (gold + haze + .55 * hot) + 73 * rim + 38 * pocket) / alpha
      data[i + 1] = (gold * (111 + 144 * smooth(light * 1.04)) + 69 * haze
        + 126 * hot * (1 - gold) + 147 * rim + 21 * pocket) / alpha
      data[i + 2] = (gold * (18 + 222 * smooth((light - .14) / 1.12)) + 5 * haze
        + 255 * rim + 50 * pocket) / alpha
      if (flowing) {
        // Blue from the base meets amber along a very thin, hotter lip.
        const lip = smooth((depth + .75) / 1.65) * (1 - smooth(depth / 4.2)) * lift
        data[i + 1] += 23 * lip * (1 - tip) + 11 * rim
        data[i + 2] += 17 * rim - 9 * light
      }
      data[i + 3] = 255 * alpha * opacity * (flowing ? 1 - .45 * pocket : 1)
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
  flowing = false,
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
  paintFlame(buffer.frame, time, visibility, flowing)
  buffer.ctx.putImageData(buffer.frame, 0, 0)

  ctx.save()
  ctx.translate(x, y + BASE_DROP * scale)
  ctx.scale(scale, scale)
  // The halo follows the flame with a short lag and lingers as it fades.
  const light = .87 + .48 * burn(time - .14) + .07 * air(time * 2.5 + 10)
  ctx.save()
  ctx.translate(4 * air(time * 1.17 - .4), -46 * flameStretch(visibility))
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
  ctx.translate(4 * air(time * 2 + 42), 3 * burn(time))
  ctx.scale(.94 + .12 * light, 1.45 + .2 * light)
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 54)
  halo.addColorStop(0, 'rgba(255, 191, 70, .38)')
  halo.addColorStop(.35, 'rgba(255, 154, 19, .19)')
  halo.addColorStop(1, 'rgba(255, 84, 7, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(0, 0, 54, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.drawImage(buffer.ctx.canvas, -WIDTH / 2, -HEIGHT, WIDTH, HEIGHT)
  ctx.restore()
}
