import { Capacitor } from '@capacitor/core'
import { ScreenOrientation } from '@capacitor/screen-orientation'
import { StatusBar } from '@capacitor/status-bar'

/**
 * Enters distraction-free display mode for a practice session.
 * On native Android, hides the status bar and optionally locks landscape.
 */
export async function enterPracticeDisplay(lockLandscape: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  await StatusBar.hide().catch(() => {})
  if (lockLandscape) {
    await ScreenOrientation.lock({ orientation: 'landscape' }).catch(() => {})
  }
}

export async function exitPracticeDisplay(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  await ScreenOrientation.unlock().catch(() => {})
  await StatusBar.show().catch(() => {})
}
