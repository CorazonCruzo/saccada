import { useSessionStore } from '@/entities/session'
import { useEffect, useRef } from 'react'
import { paintCandle, paintFire } from '@/features/animation'

/** The thumbnail uses the same fire simulation as the player, at a fraction of its resolution. */
export function LampFlame() {
  const style = useSessionStore(s => s.fireStyle)
  const candle = style === 'candle'
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const frame = ctx.createImageData(canvas.width, canvas.height)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0
    let visible = false
    const draw = () => {
      const time = performance.now() / 1000
      if (style === 'candle') paintCandle(frame, time)
      else paintFire(frame, style, time)
      ctx.putImageData(frame, 0, 0)
    }
    const update = () => {
      window.clearInterval(timer)
      if (visible && !document.hidden && !reduced.matches) timer = window.setInterval(draw, 1000 / 24)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    draw()
    observer.observe(canvas)
    reduced.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      observer.disconnect()
      reduced.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [style])
  return (
    <foreignObject className="lamp-flame" x={candle ? -18 : -30} y={candle ? -40 : -30} width={candle ? 36 : 60} height={candle ? 61.2 : 60}>
      <canvas ref={ref} width={candle ? 60 : 80} height={candle ? 102 : 80} />
    </foreignObject>
  )
}
