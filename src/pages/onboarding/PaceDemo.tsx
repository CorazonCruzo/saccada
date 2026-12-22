import { useEffect, useRef, useState } from 'react'
import { createAdaptiveSpeedState, updateAdaptiveSpeed } from '@/features/eye-tracking'
import { useTranslation } from '@/shared/lib/i18n'

/** Feed synthetic gaze samples to the session's speed controller. No video access. */
export function PaceDemo() {
  const { t } = useTranslation()
  const [lagging, setLagging] = useState(false)
  const dot = useRef<SVGGElement>(null)
  const gaze = useRef<SVGGElement>(null)
  const speed = useRef<HTMLOutputElement>(null)
  const phase = useRef(0)
  const controller = useRef(createAdaptiveSpeedState())

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let previous = performance.now()
    let frame = 0
    function tick(now: number) {
      const dt = Math.min(50, now - previous)
      previous = now
      const state = controller.current
      if (!still) phase.current += dt * state.multiplier * 0.0016
      const x = 180 + 132 * Math.sin(phase.current)
      const offset = lagging ? 0.87 : 0.045
      const eyeX = 180 + 132 * Math.sin(phase.current - offset)
      const rate = updateAdaptiveSpeed(state, now, { x: eyeX, y: 44, t: now }, x, 44, 360, 88)
      dot.current?.setAttribute('transform', 'translate(' + x + ' 44)')
      gaze.current?.setAttribute('transform', 'translate(' + eyeX + ' 44)')
      const text = Math.round(rate * 100) + '%'
      if (speed.current && speed.current.value !== text) speed.current.value = text
      if (!still || (lagging ? rate > 0.4 : rate < 1)) frame = requestAnimationFrame(tick)
    }
    tick(previous)
    return () => cancelAnimationFrame(frame)
  }, [lagging])

  return (
    <section className="pace-demo" aria-label={t.gaze.demo}>
      <div className="pace-readout">{t.gaze.demo}<output ref={speed} aria-live="off">100%</output></div>
      <svg viewBox="0 0 360 88" aria-hidden="true" fill="none" stroke="currentColor">
        <g opacity=".65" strokeWidth=".75">
          <path d="M6 44H354" />
          <ellipse cx="180" cy="44" rx="132" ry="30" />
          <ellipse cx="180" cy="44" rx="132" ry="25" strokeDasharray="1 5" />
          <path d="M39 44l9 -9 9 9 -9 9zM303 44l9 -9 9 9 -9 9z" />
          <circle cx="180" cy="44" r="34" /><circle cx="180" cy="44" r="39" strokeDasharray="1 4" />
        </g>
        <g ref={gaze} stroke="var(--saccada-teal)" strokeWidth="1.6">
          <path d="M-22 0Q0 -23 22 0Q0 23 -22 0Z" />
          <circle r="7" />
        </g>
        <g ref={dot} className="pace-dot" stroke="var(--saccada-gold)">
          <circle r="10" strokeWidth="1" />
          <circle r="7" fill="var(--saccada-gold)" />
          <circle r="2" fill="var(--saccada-bg-deep)" stroke="none" />
        </g>
      </svg>
      <div className="pace-choices">
        <button aria-pressed={!lagging} onClick={() => setLagging(false)}>{t.gaze.near}</button>
        <button aria-pressed={lagging} onClick={() => setLagging(true)}>{t.gaze.far}</button>
      </div>
    </section>
  )
}
