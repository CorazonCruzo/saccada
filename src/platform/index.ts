import { Capacitor } from '@capacitor/core'

export { acquireKeepAwake } from './keepAwake'
export {
  isHapticsSupported,
  triggerEdgeHaptic,
  triggerEyesCloseHaptic,
  triggerEyesOpenHaptic,
} from './haptics'
export { enterPracticeDisplay, exitPracticeDisplay } from './orientation'
export { subscribeBackground } from './lifecycle'
export { exportJsonFile } from './share'
export { scheduleLabReminder, cancelLabReminder } from './reminders'

export function getAppPlatform(): 'web' | 'android' {
  return Capacitor.getPlatform() === 'android' || import.meta.env.MODE === 'android' ? 'android' : 'web'
}

export function getAppMetadata() {
  return {
    version: import.meta.env.VITE_APP_VERSION ?? '0.1.0',
    commit: import.meta.env.VITE_APP_COMMIT ?? 'dev',
    platform: getAppPlatform(),
    engine: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 140) : 'unknown',
  } as const
}
