import type { PatternConfig } from '@/entities/pattern'
import { motionPoint, practiceScale, stimulusScale } from '../motion'
import { drawFlowerOfLife } from './drawFlowerOfLife'
import { drawMetatronsCube } from './drawMetatronsCube'
import { drawSeedOfLife } from './drawSeedOfLife'

const turn = Math.PI * 2
const { cos, sin } = Math
type Ink = string | CanvasGradient

/** The engraving is a still, transparent plate. Cut a soft passage through
 * its ink along the gaze axis, then put the illuminated stone behind it. */
export function paintSanctum(
  ctx: CanvasRenderingContext2D, w: number, h: number, pattern: PatternConfig, dark: boolean, visualScale: number,
) {
  const { id, trajectory } = pattern
  const scale = Math.min(1.6, visualScale)
  let angle = trajectory === 'vertical' ? Math.PI / 2 : 0
  if (trajectory === 'diagonal') {
    // The endpoints are limited on tall phones and ultrawide screens.
    const vs = practiceScale(pattern, visualScale)
    const point = motionPoint(pattern, .25, w, h, vs, 18 * stimulusScale(w, h, vs), 1000)
    angle = Math.atan2(point.y - h / 2, point.x - w / 2)
  }
  const unit = Math.min(w, h) / 840
  const x = w / (2 * unit), y = h / (2 * unit)
  const extent = Math.hypot(x, y)
  const metal = dark ? '#ffd69a' : '#99500c'
  const ivory = dark ? '#fff2c4' : '#fffff5'
  const sea = dark ? '#77dacf' : '#106568'
  const lapis = dark ? '#a0b9ff' : '#354e85'
  const color = {
    saffron: sea, indigo: lapis, teal: sea, lotus: dark ? '#ffab8d' : '#a23c3d',
  }[pattern.binduColor]
  const blue = pattern.binduColor === 'indigo'
  const lotusTone = pattern.binduColor === 'lotus' || id === 'avalokita'
  const sun = id === 'ullokita' || id === 'trataka'
  const sleep = id === 'sleep_rem'
  const strength = (sleep ? .54 : 1) * (dark ? .91 : .96)
  const weight = Math.max(1, .72 / unit)
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.scale(unit, unit)
  ctx.lineJoin = 'round'

  function stroke(ink: Ink, alpha: number, thickness = 1) {
    ctx.globalAlpha = strength * alpha
    ctx.strokeStyle = ink
    ctx.lineWidth = thickness * weight
    ctx.stroke()
  }

  function path(ink: Ink, alpha: number, width: number, ...points: number[]) {
    ctx.beginPath()
    ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    stroke(ink, alpha, width)
  }

  function circle(r: number, ink: Ink, alpha: number, thickness = 1, divisions = 0) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, turn)
    if (divisions) ctx.setLineDash([1.3, turn * r / divisions - 1.3])
    stroke(ink, alpha, thickness)
    if (divisions) ctx.setLineDash([])
  }

  function around(count: number, draw: (i: number) => void, angle = 0) {
    ctx.save()
    ctx.rotate(angle)
    for (let i = 0; i < count; i++) {
      draw(i)
      ctx.rotate(turn / count)
    }
    ctx.restore()
  }

  function glow(cx: number, cy: number, radius: number, hue: string, alpha: number) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
    g.addColorStop(0, hue)
    g.addColorStop(1, hue + '00')
    ctx.globalAlpha = alpha
    ctx.fillStyle = g
    ctx.fillRect(cx - radius, cy - radius, 2 * radius, 2 * radius)
  }

  // Faceted settings at the intersections, picked out in two different metals.
  function jewel(r: number, size: number, ink: Ink) {
    const b = size * .58
    ctx.beginPath()
    ctx.moveTo(r - size, 0)
    ctx.lineTo(r, b)
    ctx.lineTo(r + size, 0)
    ctx.lineTo(r, -b)
    ctx.closePath()
    ctx.fillStyle = ink
    ctx.globalAlpha = .58 * strength
    ctx.fill()
    stroke(metal, .6)
    path(ivory, .76, 1, r - size, 0, r, -b, r + size, 0)
  }

  // A stepped border inscribed into each sector of the instrument.
  function collar(r: number, n: number, ink: Ink) {
    const a = Math.PI / n
    const dx = r * cos(a), dy = r * sin(a)
    circle(r + 13, metal, .33)
    circle(r + 14.5, ivory, .48)
    circle(r, ink, .075, 15 / weight)
    circle(r - 14, ink, .34)
    circle(r - 21, metal, .44, 4, n * 12)
    around(n, () => {
      path(metal, .38, 1.25,
        dx, -dy + 6, r - 6, -.62 * dy, r - 6, -.27 * dy, r, -.2 * dy,
        r + 5, 0, r, .2 * dy, r - 6, .27 * dy, r - 6, .62 * dy, dx, dy - 6)
      path(ink, .56, 1, dx + 6, -dy + 7, r + 3, -.64 * dy, r + 3, -.34 * dy, r + 10, -.2 * dy)
      path(ink, .56, 1, dx + 6, dy - 7, r + 3, .64 * dy, r + 3, .34 * dy, r + 10, .2 * dy)
    }, a)
    around(n, i => jewel(r, i % 3 === 0 ? 13 : 6, i % 3 === 0 ? ink : metal))
  }

  function petals(inner: number, r: number, n: number, ink: Ink, alpha: number, angle = 0) {
    const b = Math.PI * .61 * r / n
    const d = r - inner
    around(n, () => {
      ctx.beginPath()
      ctx.moveTo(inner, 0)
      ctx.bezierCurveTo(inner + .34 * d, -b, r - .32 * d, -1.25 * b, r, 0)
      ctx.bezierCurveTo(r - .32 * d, 1.25 * b, inner + .34 * d, b, inner, 0)
      ctx.fillStyle = ink
      ctx.globalAlpha = alpha * .09 * strength
      ctx.fill()
      stroke(ink, alpha, 1.15)
      path(ink, alpha * .64, .9, inner, 0, r - 12, 0)
    }, angle)
  }

  function seal(r: number, ink: Ink) {
    circle(r, metal, .47, 1.4)
    circle(r - 4, ivory, .36)
    circle(r * .82, ink, .66, 2.4, 36)
    petals(r * .14, r * .78, 8, ink, .5)
    circle(r * .16, metal, .5)
  }

  function lattice(r: number, n: number, step: number, ink: Ink) {
    const a = turn * step / n
    around(n, () => {
      path(ink, .32, 1.05, r, 0, r * cos(a), r * sin(a))
      jewel(r, 6, ink)
    })
  }

  // Two resonators joined by a standing wave. The diagonal instrument
  // is suspended on the same axis as its trajectory.
  function resonators(diagonal: boolean) {
    const length = diagonal ? extent : x
    const d = length * (diagonal ? .64 : .57)
    const r = Math.min(397, d * 1.17)
    ctx.rotate(angle)
    around(2, side => {
      ctx.save()
      ctx.translate(d, 0)
      glow(0, 0, r * 1.28, color, .16)
      collar(r, diagonal ? 12 : 18, color)
      circle(r * 1.24, metal, .24)
      circle(r * 1.25, metal, .23, 3, 180)
      if (diagonal) {
        drawFlowerOfLife(ctx, 0, 0, Math.PI / 6, .33 * strength, r / 120, metal, color)
        lattice(r - 27, 12, 4, metal)
      } else {
        drawSeedOfLife(ctx, 0, 0, 0, .39 * strength, (r - 29) / 100, color, metal)
        lattice((r - 29) / 2, 6, 2, metal)
        circle(r * .71, color, .28, 3, 96)
        around(6, () => {
          ctx.save()
          ctx.translate((r - 29) / 2, 0)
          seal(r * .104, color)
          ctx.restore()
        })
      }
      ctx.restore()

      // Families of near-coincident arcs form a braid at their crossings.
      for (let j = -5; j <= 5; j++) {
        const amp = (side ? -1 : 1) * r * (.91 + .053 * j)
        ctx.beginPath()
        ctx.moveTo(-2 * d, 0)
        ctx.bezierCurveTo(-1.29 * d, -amp, -.71 * d, -amp, 0, 0)
        ctx.bezierCurveTo(.71 * d, amp, 1.29 * d, amp, 2 * d, 0)
        stroke(j === 0 ? metal : color, j === 0 ? .5 : .19, j === 0 ? 1.6 : .87)
      }
    })
    circle(d * 1.63, metal, .26, 1.4)
    circle(d * 1.68, color, .31, 2, 192)
    around(2, () => {
      ctx.save()
      ctx.translate(0, r * .76)
      seal(39, metal)
      ctx.restore()
    })
  }

  // A lotus, seen in profile. Its lower point follows the downward gaze.
  function lotus() {
    const span = Math.min(x * .95, 660)
    // A tall portrait screen still leaves space below the flower.
    ctx.translate(0, Math.min(y * .55, span * .69))
    glow(0, -span * .6, span, sea, .16)
    for (let k = -4; k <= 4; k++) {
      const len = (.85 + .23 * cos(k * .95) ** 2) * Math.min(1.42 * y, span * 1.23)
      ctx.save()
      ctx.rotate(.315 * k)
      for (let j = 0; j <= 7; j++) {
        const b = (.38 - j * .046) * len
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(-b * .8, -len * .25, -b, -len * .66, 0, -len)
        ctx.bezierCurveTo(b, -len * .66, b * .8, -len * .25, 0, 0)
        if (!j) {
          ctx.globalAlpha = .045
          ctx.fillStyle = k % 2 ? color : metal
          ctx.fill()
        }
        stroke(j === 0 ? metal : color, j === 0 ? .62 : .19, j === 0 ? 1.8 : .9)
      }
      ctx.translate(0, -len)
      seal(20, color)
      ctx.restore()
    }
    circle(span * .64, metal, .25)
    circle(span * .66, metal, .33, 3, 216)
    collar(span * 1.12, 24, color)
    ctx.translate(0, -Math.min(y * .75, span * .87))
    drawSeedOfLife(ctx, 0, 0, Math.PI / 6, .35 * strength, span / 220, metal, color)
    circle(span * .49, metal, .52, 1.5)
    circle(span * .5, metal, .44, 4, 144)
  }

  function sunrise() {
    ctx.translate(0, y * .33)
    glow(0, 0, 600, dark ? '#ffae48' : '#ffb62c', .22)
    const r = Math.min(y * .68, x * .82)
    around(96, i => {
      const edge = r * (1.15 + .46 * (i % 4))
      path(i % 2 ? metal : color, .31, 1, r + 14, 0, edge, 0)
      if (i % 4 === 1) jewel(edge, 13, color)
    })
    petals(r * .58, r * 1.42, 24, metal, .38)
    collar(r, 24, metal)
    lattice(.83 * r, 18, 5, color)
    drawFlowerOfLife(ctx, 0, 0, Math.PI / 6, .47 * strength, r / 145, metal, color)
    circle(r * 1.61, color, .42)
  }

  function eye() {
    const a = x * .89
    const r = Math.min(a * .51, 274)
    collar(r, 24, color)
    petals(r * .3, r - 24, 32, metal, .4)
    circle(r * .44, color, .54, 2)
    around(2, () => {
      for (let i = 0; i < 11; i++) {
        const b = r * (1.72 + i * .09)
        ctx.beginPath()
        ctx.moveTo(-a, 0)
        ctx.quadraticCurveTo(0, -b, a, 0)
        stroke(i === 2 ? metal : color, i === 2 ? .62 : .24, i === 2 ? 2 : .88)
      }
      ctx.save()
      ctx.translate(a, 0)
      seal(58, color)
      ctx.restore()
    })
  }

  function loops(vertical: boolean) {
    if (vertical) ctx.rotate(Math.PI / 2)
    const span = (vertical ? y : x) * .86
    const r = Math.min(329, span * .47)
    around(2, () => {
      for (let i = 0; i < 19; i++) {
        ctx.beginPath()
        ctx.ellipse(span / 2, 0, span / 2, r * (.52 + .02 * i), (i - 9) * .037, 0, turn)
        stroke(i % 6 ? color : metal, i % 6 ? .26 : .54)
      }
      ctx.save()
      ctx.translate(span / 2, 0)
      circle(r, metal, .53, 1.6)
      circle(r - 8, color, .67, 4, 120)
      if (vertical) {
        lattice(r * .89, 12, 4, metal)
        petals(0, r * .72, 12, color, .4)
      } else {
        circle(.56 * r, color, .57)
        ctx.translate(-.16 * r, -.055 * r)
        circle(.48 * r, metal, .64, 2)
      }
      ctx.restore()
    })
  }

  function mandala() {
    ctx.scale(scale, scale)
    if (id === 'trataka') {
      // Keep the field open around the flame. Six marks register the outer
      // vertices of the cube against a broken meridian.
      drawMetatronsCube(ctx, 0, 0, 0, .3 * strength, 3.5, metal, color)
      around(6, () => {
        jewel(350, 5, metal)
        ctx.beginPath()
        ctx.arc(0, 0, 350, .052, turn / 6 - .052)
        stroke(metal, .32)
        ctx.beginPath()
        ctx.arc(0, 0, 357, .29, turn / 6 - .29)
        stroke(color, .42, 1.5)
      })
    } else if (id === 'sama') {
      petals(209, 310, 16, color, .48)
      petals(238, 326, 16, metal, .47, Math.PI / 16)
      circle(228, metal, .45, 1.7)
      for (const r of [224, 176, 113]) lattice(r, 6, 2, r === 176 ? color : metal)
    } else if (id === 'nimilita') {
      around(36, () => {
        ctx.beginPath()
        ctx.ellipse(148, 0, 188, 92, Math.PI / 6, 0, turn)
        stroke(color, .32)
      })
      petals(86, 307, 12, metal, .43)
      circle(244, metal, .5, 3, 120)
    } else {
      drawSeedOfLife(ctx, 0, 0, 0, .51 * strength, 3.3, color, metal)
      lattice(330, 12, 4, color)
      lattice(330, 12, 3, metal)
      petals(32, 165, 12, color, .36)
    }
  }

  glow(0, 0, 460, color, dark ? .074 : .061)
  if (id !== 'trataka') {
    const frame = Math.max(516, .82 * Math.max(x, y))
    circle(frame + 67, color, .19)
    lattice(frame, 12, 3, metal)
    collar(frame, 24, color)
    around(12, () => {
      ctx.save()
      ctx.translate(frame, 0)
      circle(frame * .26, color, .22)
      circle(frame * .275, metal, .28, 2, 90)
      ctx.restore()
    })
  }
  ctx.save()
  switch (id) {
    case 'emdr_classic': case 'emdr_diagonal': resonators(id === 'emdr_diagonal'); break
    case 'avalokita': lotus(); break
    case 'ullokita': sunrise(); break
    case 'pralokita': eye(); break
    case 'anuvritta': case 'sleep_rem': loops(id === 'anuvritta'); break
    case 'sachi':
      drawFlowerOfLife(ctx, 0, 0, 0, .54 * strength, 3.5, metal, color)
      collar(393, 18, metal)
      lattice(374, 12, 4, color)
      break
    default: mandala()
  }
  ctx.restore()

  ctx.save()
  ctx.rotate(angle)
  const radial = trajectory === 'fixation' || trajectory === 'circular'
  const radius = id === 'trataka' ? 305 : 177
  const mask = radial ? ctx.createRadialGradient(0, 0, 0, 0, 0, radius * scale)
    : ctx.createLinearGradient(0, -185, 0, 185)
  if (radial) {
    mask.addColorStop(0, '#000')
    mask.addColorStop(.36, id === 'trataka' ? '#000' : '#000e')
    mask.addColorStop(.7, '#0004')
    mask.addColorStop(1, '#0000')
  } else {
    mask.addColorStop(0, '#0000')
    mask.addColorStop(.35, '#0009')
    mask.addColorStop(.5, '#000e')
    mask.addColorStop(.65, '#0009')
    mask.addColorStop(1, '#0000')
  }
  ctx.globalCompositeOperation = 'destination-out'
  ctx.globalAlpha = 1
  ctx.fillStyle = mask
  ctx.fillRect(-extent, -extent, 2 * extent, 2 * extent)
  ctx.restore()

  ctx.globalCompositeOperation = 'destination-over'
  if (id === 'trataka') {
    glow(0, -34, 207 * scale, dark ? '#ec7425' : '#733513', dark ? .22 : .68)
  }
  const cool = blue ? '#526cac' : sun ? '#89543b' : '#298483'
  const warm = lotusTone ? '#da724c' : blue ? '#915a93' : '#e6a03c'
  around(2, () => {
    glow(x * .88, -y * .84, extent * .86, cool, dark ? .28 : .17)
    glow(-x * .95, -y * .65, extent * .73, warm, dark ? .13 : .22)
  })
  const stone = ctx.createRadialGradient(0, 0, 0, 0, 0, extent)
  stone.addColorStop(0, dark ? (blue ? '#171a33' : '#0d1e29') : '#fffcf2')
  stone.addColorStop(.5, dark ? (blue ? '#0e1129' : '#0b1923') : '#fbf4e7')
  stone.addColorStop(1, dark ? '#02060d' : '#e4d4b9')
  ctx.globalAlpha = 1
  ctx.fillStyle = stone
  ctx.fillRect(-x, -y, 2 * x, 2 * y)
  ctx.restore()
}
