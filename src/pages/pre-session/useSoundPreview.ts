import { useCallback, useEffect, useState } from 'react'
import { useSessionStore } from '@/entities/session'
import { motionPoint, practiceScale } from '@/features/animation'
import { useAudio } from '@/features/audio'

/** Listen on demand. No session, camera, or haptic feedback is started. */
export function useSoundPreview(visualPreview: boolean) {
  const engine = useAudio()
  const [listening, setListening] = useState(false)
  const stop = useCallback(() => {
    engine.stop()
    setListening(false)
  }, [engine])

  function listen() {
    if (listening) return stop()
    const { selectedPattern, volume, bellsOnly } = useSessionStore.getState()
    engine.init()
    engine.setVolume((volume / 100) ** 2)
    engine.start(selectedPattern.audioConfig, bellsOnly)
    setListening(true)
  }

  useEffect(() => {
    if (!listening) return
    const { selectedPattern, bellsOnly } = useSessionStore.getState()
    const start = performance.now()
    const timer = window.setTimeout(stop, bellsOnly ? 6900 : 16_000)
    const bells = bellsOnly ? [
      window.setTimeout(() => engine.strikePhaseTransition('close'), 650),
      window.setTimeout(() => engine.strikePhaseTransition('open'), 3550),
    ] : []
    const onVisibility = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', onVisibility)

    // While the canvas is hidden, reproduce its path for pan and pitch.
    // An open visual preview drives the audio directly via SessionPlayer.
    let frame = 0
    if (!visualPreview && !bellsOnly && selectedPattern.cycleDuration) {
      const period = selectedPattern.cycleDuration
      let previous = start
      let cycle = 0
      function update(now: number) {
        const { speed, visualScale } = useSessionStore.getState()
        cycle = (cycle + (now - previous) * speed / period) % 1
        previous = now
        const { innerWidth: w, innerHeight: h } = window
        const scale = practiceScale(selectedPattern, visualScale)
        const inset = 18 * Math.max(.85, Math.min(w, h) / 700 * scale)
        const point = motionPoint(selectedPattern, cycle, w, h, scale, inset, now - start)
        engine.setPan(2 * point.x / w - 1)
        engine.setPitchBend(2 * point.y / h - 1)
        engine.setPulseSpeed(speed)
        frame = requestAnimationFrame(update)
      }
      frame = requestAnimationFrame(update)
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      clearTimeout(timer)
      bells.forEach(id => clearTimeout(id))
      cancelAnimationFrame(frame)
    }
  }, [engine, listening, stop, visualPreview])

  return { listening, listen, stop, engine }
}
