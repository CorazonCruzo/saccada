import { useEffect, type RefObject } from 'react'

/**
 * Smoothly drives `--px` and `--py` (-1..1) CSS custom properties on the
 * Atlantis hall section from desktop pointer position or mobile gyroscope tilt.
 * Automatically disables itself under prefers-reduced-motion or while paused.
 */
export function useHallParallax(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current
    if (!el || !active || typeof window === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    // Apply on the closest quick-practice section so both the stone hall background
    // and the suspended astrolabe share one synchronized 3D perspective plane.
    const host = el.closest<HTMLElement>('.quick-practice') ?? el
    let targetX = 0
    let targetY = 0
    let curX = 0
    let curY = 0
    let raf = 0

    const tick = () => {
      curX += (targetX - curX) * 0.09
      curY += (targetY - curY) * 0.09
      host.style.setProperty('--px', curX.toFixed(4))
      host.style.setProperty('--py', curY.toFixed(4))
      if (Math.abs(targetX - curX) > 0.001 || Math.abs(targetY - curY) > 0.001) {
        raf = requestAnimationFrame(tick)
      } else {
        raf = 0
      }
    }

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      targetX = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1))
      targetY = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1))
      schedule()
    }

    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
      schedule()
    }

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      // Gentle handheld tilt around natural ~45° viewing angle
      targetX = Math.max(-1, Math.min(1, e.gamma / 28))
      targetY = Math.max(-1, Math.min(1, (e.beta - 45) / 28))
      schedule()
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('pointerleave', onPointerLeave, { passive: true })
    window.addEventListener('deviceorientation', onOrientation, { passive: true })

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('deviceorientation', onOrientation)
      host.style.removeProperty('--px')
      host.style.removeProperty('--py')
    }
  }, [ref, active])
}
