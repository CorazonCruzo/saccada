import { useEffect, type RefObject } from 'react'
import { isLowPowerDevice } from '@/shared/lib/deviceTier'

/**
 * Smoothly drives `--px` and `--py` (-1..1) CSS custom properties on the
 * Atlantis hall section using critically-damped viscous fluid physics
 * (frame-rate independent, zero jitter, calm buoyant head-turn feel as if
 * floating gently in still temple water).
 */
export function useHallParallax(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current
    if (!el || !active || typeof window === 'undefined') return
    if (isLowPowerDevice()) return

    const host = el.closest<HTMLElement>('.quick-practice') ?? el
    let targetX = 0
    let targetY = 0
    let posX = 0
    let posY = 0
    let velX = 0
    let velY = 0
    let prevNow = 0
    let raf = 0

    // Critically damped second-order spring (zeta = 1.0): responsive, silky aquatic
    // inertia — zero frame-1 yank, zero selfie-stick wobble, unmistakable 3D look-around.
    const omega = 4.6

    const tick = (now: number) => {
      const dt = prevNow ? Math.min(0.05, Math.max(0.004, (now - prevNow) / 1000)) : 1 / 60
      prevNow = now

      const ax = omega * omega * (targetX - posX) - 2 * omega * velX
      const ay = omega * omega * (targetY - posY) - 2 * omega * velY
      velX += ax * dt
      velY += ay * dt
      posX += velX * dt
      posY += velY * dt

      host.style.setProperty('--px', posX.toFixed(4))
      host.style.setProperty('--py', posY.toFixed(4))

      const moving =
        Math.abs(targetX - posX) > 0.0008 ||
        Math.abs(targetY - posY) > 0.0008 ||
        Math.abs(velX) > 0.001 ||
        Math.abs(velY) > 0.001

      if (moving) {
        raf = requestAnimationFrame(tick)
      } else {
        posX = targetX
        posY = targetY
        velX = 0
        velY = 0
        host.style.setProperty('--px', posX.toFixed(4))
        host.style.setProperty('--py', posY.toFixed(4))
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

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      const rawX = (e.clientX / w) * 2 - 1
      const rawY = (e.clientY / h) * 2 - 1
      // Soft S-curve gaze compression; wide calm horizontal look-around, gentle vertical pitch
      targetX = Math.tanh(rawX * 1.05)
      targetY = Math.tanh(rawY * 0.7) * 0.48
      schedule()
    }

    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
      schedule()
    }

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      targetX = Math.tanh((e.gamma / 34) * 0.85)
      targetY = Math.tanh(((e.beta - 45) / 38) * 0.6) * 0.35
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
