import { paintFire, type FireField } from './fireField'
import { hasWebglStar, renderStarWebgl } from './drawStarWebgl'
import { hasWebglAurora, renderAuroraWebgl } from './drawAuroraWebgl'

export { hasWebglStar, hasWebglAurora }

function buffer(size: number, frameSize = size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  return { ctx, frame: ctx.createImageData(frameSize, frameSize) }
}

interface Renderer {
  layer: NonNullable<ReturnType<typeof buffer>>
  style: FireField
  tick: number
  samples: number
  cost: number
  late: number
  limit: number
}
const renderers = new WeakMap<CanvasRenderingContext2D, Renderer>()

// Budget the texture separately from the player clock. A slow device can reduce
// the number of texels, then the refresh rate, without slowing a practice.
function texture(ctx: CanvasRenderingContext2D, style: FireField, size: number, time: number) {
  let state = renderers.get(ctx)
  const star = style === 'helios' || style === 'sun'
  const max = star ? 320 : 256
  const limit = state?.style === style ? state.limit : max
  const n = Math.min(limit, size > 300 ? max : size > 130 ? 192 : 128)
  if (!state || n !== state.layer.frame.width) {
    const layer = buffer(n)
    if (!layer) return
    state = { layer, style, tick: -1, samples: 0, cost: 0, late: 0, limit }
    renderers.set(ctx, state)
  }
  if (style !== state.style) {
    state.limit = limit
    state.cost = state.samples = state.late = 0
  }
  const { layer } = state
  const fps = limit <= 96 ? 15 : 30
  const tick = Math.floor(time * fps)
  if (tick !== state.tick || style !== state.style) {
    const start = performance.now()
    paintFire(layer.frame, style, tick / fps)
    layer.ctx.putImageData(layer.frame, 0, 0)
    // Ignore first-use compilation and isolated scheduling stalls.
    if (state.samples++ > 0) {
      state.cost += Math.min(12, performance.now() - start)
      if (tick > state.tick + 1) state.late++
    }
    state.tick = tick
    state.style = style
    if (state.samples === 16) {
      // Keep the fine currents while the 30 Hz texture meets its deadlines.
      // Leave at least 6 ms for the rest of a 60 Hz frame.
      const budget = star && state.late < 2 ? 10 : 4
      if (state.cost > 15 * budget) state.limit = Math.max(96, Math.floor(n * .75))
      state.cost = state.samples = state.late = 0
    }
  }
  return layer.ctx.canvas
}

function sparks(ctx: CanvasRenderingContext2D, t: number, size: number) {
  for (let i = 0; i < 15; i++) {
    const age = (i * .618 + t * (.23 + .043 * (i % 6))) % 1
    const x = .29 * Math.sin(i * 9.42 + i * .37) + .045 * Math.sin(t * 2 + i + age * 7)
    const y = .27 - age * .72
    const r = size * (.002 + .002 * Math.sin(i + 2)) + .3
    ctx.fillStyle = `rgba(255, ${168 + 72 * Math.sin(i)}, 53, ${.85 * Math.sin(age * Math.PI)})`
    ctx.beginPath()
    ctx.ellipse(x * size, y * size, .64 * r, r * 1.6, Math.sin(i + age) * .35, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function drawFire(ctx: CanvasRenderingContext2D, style: FireField, x: number, y: number,
  time: number, size: number, visibility: number, daylight: boolean) {
  if (visibility <= 0 || size <= 0) return
  const star = style === 'helios' || style === 'sun'
  const image = (star ? renderStarWebgl(style === 'helios', size, time, daylight) : null)
    ?? (style === 'spire' ? renderAuroraWebgl(size, time, daylight) : null)
    ?? texture(ctx, style, size, time)
  if (!image) return
  ctx.save()
  ctx.globalAlpha *= visibility
  ctx.translate(x, y)
  const radius = size * (style === 'spire' ? .82 : .72)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
  if (style === 'helios') {
    glow.addColorStop(0, daylight ? '#d6681c7a' : '#ffd980c4')
    glow.addColorStop(.32, daylight ? '#248c8a4a' : '#35bdb455')
    glow.addColorStop(.58, daylight ? '#1e6e721a' : '#1b7a801e')
    glow.addColorStop(1, '#124a5200')
  } else if (style === 'spire') {
    glow.addColorStop(0, daylight ? '#198b7862' : '#40ffd092')
    glow.addColorStop(.34, daylight ? '#4f38a842' : '#6f42ff58')
    glow.addColorStop(.62, daylight ? '#8f2e8a1c' : '#c842c024')
    glow.addColorStop(1, '#180c3600')
  } else {
    glow.addColorStop(0, daylight ? '#d8591688' : '#ffe789ce')
    glow.addColorStop(.35, daylight ? '#f79c355c' : '#ffac345f')
    glow.addColorStop(.56, daylight ? '#ffaa351f' : '#ff7a161e')
    glow.addColorStop(1, '#ff700000')
  }
  ctx.fillStyle = glow
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  ctx.drawImage(image, -size / 2, -size / 2, size, size)
  if (style === 'bonfire') sparks(ctx, time, size)
  ctx.restore()
}

// Lazily fill one 2-second atlas, ~768 KiB. Moving the point always costs
// one small blit, even when the eye tracker is active.
const phases = 48
const side = 64
let atlas: ReturnType<typeof buffer>
const ready = new Set<number>()

export function drawCorona(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number, dim: number) {
  if (dim <= 0) return
  atlas ??= buffer(side * 7, side)
  if (!atlas) return
  const phase = Math.floor(time * phases / 2) % phases
  const sx = (phase % 7) * side, sy = Math.floor(phase / 7) * side
  if (!ready.has(phase)) {
    paintFire(atlas.frame, 'corona', phase * Math.PI * 2 / phases)
    atlas.ctx.putImageData(atlas.frame, sx, sy)
    ready.add(phase)
  }
  const half = 1.69 * r
  ctx.save()
  ctx.globalAlpha *= dim * .92
  ctx.drawImage(atlas.ctx.canvas, sx, sy, side, side, x - half, y - half, half * 2, half * 2)
  ctx.restore()
}
