/** A steady, legible centre surrounded by a slowly breathing halo. */
export function drawBindu(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  pulsePhase: number,
  baseRadius = 16,
  dimFactor = 1,
  daylight = false,
) {
  ctx.save()
  ctx.globalAlpha *= dimFactor
  const r = baseRadius * (1 + Math.sin(pulsePhase) * .09)
  if (daylight) {
    // A dark, continuous disc is legible even between two light highlights.
    const radius = baseRadius * .68
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 2.95)
    halo.addColorStop(0, color + 'b0')
    halo.addColorStop(.24, color + '52')
    halo.addColorStop(.49, color + '20')
    halo.addColorStop(1, color + '00')
    ctx.fillStyle = halo
    ctx.fillRect(x - r * 3, y - r * 3, 6 * r, 6 * r)
    const body = ctx.createRadialGradient(x, y, 0, x, y, radius)
    body.addColorStop(0, '#fffbdf')
    body.addColorStop(.13, '#fff3c9')
    body.addColorStop(.25, color)
    body.addColorStop(.74, color)
    body.addColorStop(.94, '#271c1a')
    body.addColorStop(1, color)
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = body
    ctx.fill()
    ctx.lineWidth = Math.max(1, radius * .1)
    ctx.strokeStyle = '#fff5d9'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, radius * 1.23, 0, Math.PI * 2)
    ctx.strokeStyle = color + 'a6'
    ctx.lineWidth = Math.max(.8, radius * .05)
    ctx.stroke()
    ctx.restore()
    return
  }
  const aura = ctx.createRadialGradient(x, y, 0, x, y, r * 3.6)
  aura.addColorStop(0, color)
  aura.addColorStop(.12, color + 'd8')
  aura.addColorStop(.23, color + '65')
  aura.addColorStop(.5, color + '21')
  aura.addColorStop(1, color + '00')
  ctx.fillStyle = aura
  ctx.fillRect(x - r * 3.6, y - r * 3.6, r * 7.2, r * 7.2)

  const core = ctx.createRadialGradient(x, y, 0, x, y, baseRadius * .68)
  core.addColorStop(0, '#fffef8')
  core.addColorStop(.36, '#fffef8f2')
  core.addColorStop(.6, color)
  core.addColorStop(.72, '#ffffff9c')
  core.addColorStop(.86, color + '40')
  core.addColorStop(1, color + '00')
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(x, y, baseRadius * .68, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
