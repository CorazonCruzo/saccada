import type { Point } from '@/shared/lib/math'

export interface TrailPoint extends Point { time: number }

/** A short, continuous afterglow. Sample age controls both width and
 * intensity so that the tail lasts as long on a 120 Hz phone as at 60 Hz. */
export function drawTrail(
  ctx: CanvasRenderingContext2D,
  trail: TrailPoint[],
  color: string,
  scale: number,
  now: number,
  lifetime: number,
) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1]
    const b = trail[i]
    const strength = 1 - (now - a.time) / lifetime
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineWidth = (1 + 8 * strength) * scale
    ctx.globalAlpha = strength * strength * .075
    ctx.stroke()
    ctx.lineWidth = (.5 + 2.2 * strength) * scale
    ctx.globalAlpha = strength * strength * .34
    ctx.stroke()
  }
  ctx.restore()
}
