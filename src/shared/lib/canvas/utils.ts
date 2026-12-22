/** Keep logical coordinates in CSS pixels even when the backing buffer is capped. */
export function setupCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  maxDpr = Infinity,
): { dpr: number } {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
  canvas.width = width * dpr
  canvas.height = height * dpr
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  return { dpr }
}
