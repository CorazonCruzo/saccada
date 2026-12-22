import type { PatternConfig } from '@/entities/pattern'

/** A pair of projected scales. The middle of the gaze path stays unmarked. */
export function paintMeridians(
  ctx: CanvasRenderingContext2D, w: number, h: number, pattern: PatternConfig, dark: boolean,
) {
  const { trajectory, id, visual } = pattern
  const radius = Math.min(w, h) / 2
  const upright = trajectory === 'vertical'
  const still = trajectory === 'fixation'
  const night = id === 'sleep_rem'
  const accent = {
    saffron: '#efb973', indigo: '#9ca8ee', lotus: '#eba09e', teal: '#8acedd',
  }[pattern.binduColor]
  const light = dark ? accent : '#916342'
  const blue = dark ? '#80bce7' : '#546989'
  const extent = Math.hypot(w, h) / 2

  ctx.save()
  ctx.translate(w / 2, h / 2)
  const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, extent)
  const field = ['#15172b', '#0d1022', '#060710']
  wash.addColorStop(0, dark ? field[0] : '#fffcf6')
  wash.addColorStop(.56, dark ? field[1] : '#f6f3ed')
  wash.addColorStop(1, dark ? field[2] : '#e8e5df')
  ctx.fillStyle = wash
  ctx.fillRect(-w / 2, -h / 2, w, h)

  // Centre the relief in a pool of warm light. Only the scale moves during fixation.
  if (still || trajectory === 'circular') {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.14)
    glow.addColorStop(0, accent + (visual === 'flame' ? '52' : '33'))
    glow.addColorStop(.64, blue + '11')
    glow.addColorStop(1, blue + '00')
    ctx.fillStyle = glow
    ctx.fillRect(-w / 2, -h / 2, w, h)
    if (w > h) ctx.rotate(Math.PI / 2)
  } else if (upright) {
    ctx.rotate(Math.PI / 2)
  } else if (trajectory === 'diagonal') {
    ctx.rotate(-Math.atan2(h, w))
  }

  const side = still || trajectory === 'circular' ? Math.max(w, h) / 2
    : trajectory === 'diagonal' ? w * h / (2 * extent) : (upright ? w : h) / 2
  const quiet = still || trajectory === 'circular' ? Math.max(.84 * radius, side * .55)
    : trajectory === 'figure8' ? side * .74 : side * .53
  const size = Math.min(1.4, Math.max(.48, radius / 420))
  const alpha = (night ? .38 : still ? .62 : 1) * (dark ? 1 : .72)
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI)
    const spread = Math.max(side, radius)
    const halo = ctx.createRadialGradient(0, side * 1.07, 0, 0, side * 1.07, spread * .9)
    const edge = i === 0 ? light : blue
    halo.addColorStop(0, edge + '33')
    halo.addColorStop(1, edge + '00')
    ctx.globalAlpha = alpha
    ctx.fillStyle = halo
    ctx.fillRect(-extent, 0, extent * 2, extent)

    // The arcs recede from the trajectory, including on tall phone screens.
    const bend = extent * (trajectory === 'figure8' ? 1.25 : 2.1)
    const angle = Math.min(.72, extent / bend)
    function arc(offset: number, opacity: number, thickness = 1, dash: number[] = []) {
      ctx.strokeStyle = edge
      ctx.globalAlpha = opacity * alpha
      ctx.lineWidth = thickness * size
      ctx.setLineDash(dash.map(d => d * size))
      const r = bend + offset * side
      ctx.beginPath()
      ctx.arc(0, quiet + bend, r, -Math.PI / 2 - angle, -Math.PI / 2 + angle)
      ctx.stroke()
    }
    arc(0, .12)
    arc(-.023, .28, 2.5, [1, 8])
    arc(-.107, .19)
    arc(-.12, .15, 7, [1, 4])
    arc(-.132, .28, 8, [1, 24])
    arc(-.18, .16)
    arc(-.28, .15, 1, [10, 6, 2, 6])
    arc(-.34, .12)
  }
  ctx.restore()
}
