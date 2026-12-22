import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { canVibrate, pulseEdge, pulseEyesClose, pulseEyesOpen } from '@/features/haptics'

let nativeEyesSignalEndsAt = 0

export function isHapticsSupported(): boolean {
  return Capacitor.isNativePlatform() || canVibrate()
}

export function triggerEdgeHaptic(): void {
  if (Capacitor.isNativePlatform()) {
    if (performance.now() < nativeEyesSignalEndsAt) return
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
    return
  }
  pulseEdge()
}

export function triggerEyesCloseHaptic(): void {
  if (Capacitor.isNativePlatform()) {
    nativeEyesSignalEndsAt = performance.now() + 80
    void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {})
    return
  }
  pulseEyesClose()
}

export function triggerEyesOpenHaptic(): void {
  if (Capacitor.isNativePlatform()) {
    nativeEyesSignalEndsAt = performance.now() + 260
    void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {})
    window.setTimeout(() => {
      void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {})
    }, 150)
    return
  }
  pulseEyesOpen()
}
