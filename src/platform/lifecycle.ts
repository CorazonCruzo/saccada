import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { App } from '@capacitor/app'

/**
 * Subscribes to background / interruption events (tab switch, screen lock,
 * incoming call, app switch). Fires `onBackground` whenever the practice
 * is no longer in the foreground.
 */
export function subscribeBackground(onBackground: () => void): () => void {
  const handleVisibility = () => {
    if (document.hidden) onBackground()
  }
  const handlePageHide = () => onBackground()

  document.addEventListener('visibilitychange', handleVisibility)
  window.addEventListener('pagehide', handlePageHide)

  let nativeHandle: PluginListenerHandle | null = null
  let cancelled = false

  if (Capacitor.isNativePlatform()) {
    void App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) onBackground()
    }).then((handle) => {
      if (cancelled) void handle.remove()
      else nativeHandle = handle
    }).catch(() => {})
  }

  return () => {
    cancelled = true
    document.removeEventListener('visibilitychange', handleVisibility)
    window.removeEventListener('pagehide', handlePageHide)
    if (nativeHandle) {
      void nativeHandle.remove()
      nativeHandle = null
    }
  }
}
