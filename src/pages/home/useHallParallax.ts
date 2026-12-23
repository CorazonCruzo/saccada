import { useEffect, type RefObject } from 'react'
import { isLowPowerDevice } from '@/shared/lib/deviceTier'

/**
 * Smoothly drives `--px` and `--py` (-1..1) CSS custom properties on the
 * Atlantis hall section using viscous two-stage exponential fluid smoothing
 * (guaranteed unconditionally stable at any frame rate, silky aquatic glide
 * with zero selfie-stick twitch and unmistakable look-around responsiveness).
 */
export function useHallParallax(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current
    if (!el || !active || typeof window === 'undefined') return
    if (isLowPowerDevice()) return

    const host = el.closest<HTMLElement>('.quick-practice') ?? el
    let targetX = 0
    let targetY = 0
    let midX = 0
    let midY = 0
    let curX = 0
    let curY = 0
    let prevNow = 0
    let raf = 0

    // Two-stage cascaded exponential damper = C1-smooth aquatic inertia
    // (zero velocity jump on frame 1, unconditionally stable at 15..240 Hz!)
    const tick = (now: number) => {
      const dt = prevNow ? Math.min(0.12, Math.max(0.004, (now - prevNow) / 1000)) : 1 / 60
      prevNow = now

      const k1 = 1 - Math.exp(-dt * 6.5)
      const k2 = 1 - Math.exp(-dt * 4.8)
      midX += (targetX - midX) * k1
      midY += (targetY - midY) * k1
      curX += (midX - curX) * k2
      curY += (midY - curY) * k2

      host.style.setProperty('--px', curX.toFixed(4))
      host.style.setProperty('--py', curY.toFixed(4))

      const moving =
        Math.abs(targetX - curX) > 0.0008 ||
        Math.abs(targetY - curY) > 0.0008 ||
        Math.abs(midX - curX) > 0.0008 ||
        Math.abs(midY - curY) > 0.0008

      if (moving) {
        raf = requestAnimationFrame(tick)
      } else {
        midX = curX = targetX
        midY = curY = targetY
        host.style.setProperty('--px', curX.toFixed(4))
        host.style.setProperty('--py', curY.toFixed(4))
        prevNow = 0
        raf = 0
      }
    }

    const schedule = () => {
      if (!raf) {
        prevNow = 0
        raf = requestAnimationFrame(tick)
      }
    }

    const updateFromClient = (clientX: number, clientY: number) => {
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      const rawX = (clientX / w) * 2 - 1
      const rawY = (clientY / h) * 2 - 1
      targetX = Math.tanh(rawX * 1.15)
      targetY = Math.tanh(rawY * 0.75) * 0.5
      schedule()
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      updateFromClient(e.clientX, e.clientY)
    }

    const onMouseMove = (e: MouseEvent) => {
      updateFromClient(e.clientX, e.clientY)
    }

    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
      schedule()
    }

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      targetX = Math.tanh((e.gamma / 32) * 0.95)
      targetY = Math.tanh(((e.beta - 45) / 36) * 0.6) * 0.38
      schedule()
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('mousemove', onMouseMove, { passive: true })
    document.addEventListener('pointerleave', onPointerLeave, { passive: true })
    window.addEventListener('deviceorientation', onOrientation, { passive: true })

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('deviceorientation', onOrientation)
      host.style.removeProperty('--px')
      host.style.removeProperty('--py')
    }
  }, [ref, active])
}
