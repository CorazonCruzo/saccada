import { useEffect, type RefObject } from 'react'
import { isLowPowerDevice } from '@/shared/lib/deviceTier'

/**
 * Smoothly drives `--px` and `--py` (-1..1) CSS custom properties on the
 * Atlantis hall section using a 3-stage C2-continuous aquatic fluid filter
 * (zero velocity jump, zero acceleration jerk, silky underwater momentum,
 * unconditionally stable at 15..240 Hz).
 */
export function useHallParallax(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current
    if (!el || !active || typeof window === 'undefined') return
    if (isLowPowerDevice()) return

    const host = el.closest<HTMLElement>('.quick-practice') ?? el
    let targetX = 0
    let targetY = 0
    let s1X = 0
    let s1Y = 0
    let s2X = 0
    let s2Y = 0
    let curX = 0
    let curY = 0
    let prevNow = 0
    let raf = 0

    // Three-stage cascaded exponential inertia = C2-smooth aquatic look-around:
    // silky gentle start, deep fluid glide, weightless buoyant settle.
    const tick = (now: number) => {
      const dt = prevNow ? Math.min(0.1, Math.max(0.003, (now - prevNow) / 1000)) : 1 / 60
      prevNow = now

      const k1 = 1 - Math.exp(-dt * 4.6)
      const k2 = 1 - Math.exp(-dt * 3.5)
      const k3 = 1 - Math.exp(-dt * 3.1)

      s1X += (targetX - s1X) * k1
      s1Y += (targetY - s1Y) * k1
      s2X += (s1X - s2X) * k2
      s2Y += (s1Y - s2Y) * k2
      curX += (s2X - curX) * k3
      curY += (s2Y - curY) * k3

      host.style.setProperty('--px', curX.toFixed(5))
      host.style.setProperty('--py', curY.toFixed(5))

      const moving =
        Math.abs(targetX - curX) > 0.00015 ||
        Math.abs(targetY - curY) > 0.00015 ||
        Math.abs(s1X - curX) > 0.00015 ||
        Math.abs(s1Y - curY) > 0.00015 ||
        Math.abs(s2X - curX) > 0.00015 ||
        Math.abs(s2Y - curY) > 0.00015

      if (moving) {
        raf = requestAnimationFrame(tick)
      } else {
        s1X = s2X = curX = targetX
        s1Y = s2Y = curY = targetY
        host.style.setProperty('--px', curX.toFixed(5))
        host.style.setProperty('--py', curY.toFixed(5))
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
      targetX = Math.tanh(rawX * 1.25)
      targetY = Math.tanh(rawY * 0.95) * 0.68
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
      targetX = Math.tanh((e.gamma / 28) * 1.1)
      targetY = Math.tanh(((e.beta - 45) / 32) * 0.8) * 0.55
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
