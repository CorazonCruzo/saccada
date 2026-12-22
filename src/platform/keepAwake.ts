import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'

/**
 * Keeps the screen awake during an active practice set.
 * Uses native KeepAwake on Capacitor Android (WebView WakeLock is unreliable)
 * and falls back to the Screen Wake Lock API on browsers.
 */
export function acquireKeepAwake(): () => void {
  let released = false
  let sentinel: WakeLockSentinel | null = null

  if (Capacitor.isNativePlatform()) {
    void KeepAwake.keepAwake().catch(() => {})
  } else if (typeof navigator !== 'undefined' && navigator.wakeLock) {
    void navigator.wakeLock.request('screen').then(
      (lock) => {
        if (released) void lock.release().catch(() => {})
        else sentinel = lock
      },
      () => {},
    )
  }

  return () => {
    if (released) return
    released = true
    if (Capacitor.isNativePlatform()) {
      void KeepAwake.allowSleep().catch(() => {})
    } else if (sentinel) {
      void sentinel.release().catch(() => {})
      sentinel = null
    }
  }
}
