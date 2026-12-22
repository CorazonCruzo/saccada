/**
 * Lightweight device capability probe so low-RAM / low-power phones stay silky
 * smooth without spinning up heavy full-bleed GPU shaders or extra textures.
 */

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number
  connection?: {
    saveData?: boolean
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

export function isLowPowerDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true
  if (prefersReducedMotion()) return true

  const nav = navigator as NavigatorWithHints
  if (nav.connection?.saveData) return true
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true

  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  if (coarsePointer && typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4) {
    return true
  }
  return false
}

/** Full-bleed WebGL2 temple hall runs only on capable, motion-enabled devices. */
export function shouldEnableWebglHall(): boolean {
  return !isLowPowerDevice()
}

/** Adaptive texture ceiling for Helios / Aurora / Sun / Candle GPU renderers. */
export function getFireMaxTextureSize(): number {
  if (typeof window === 'undefined') return 256
  if (isLowPowerDevice()) return 256
  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  return coarsePointer ? 384 : 512
}
