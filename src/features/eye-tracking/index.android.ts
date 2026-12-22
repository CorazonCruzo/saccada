import { useCallback } from 'react'
import type { CameraIssue, CameraPermissionState } from './cameraPermission'
import type { GazePoint } from './EyeTracker'
import type { NormalizedLandmark } from './mediapipe/iris-extractor'

export {
  createAdaptiveSpeedState,
  updateAdaptiveSpeed,
  type AdaptiveSpeedState,
} from './adaptiveSpeed'
export { GazeLog } from './gazeLog'
export { CameraHelp } from './CameraHelp'
export type { CameraIssue, CameraPermissionState, GazePoint, NormalizedLandmark }

/**
 * Android build stub: camera eye tracking and MediaPipe (42 MB WASM + model)
 * are intentionally omitted from the offline Android APK.
 */
export class EyeTracker {
  async start(): Promise<void> {
    throw new Error('Eye tracking is not available in the Android build')
  }
  setRunning(): void {}
  showVideo(): void {}
  getVideoElement(): HTMLVideoElement | null { return null }
  recordCalibrationPoint(): boolean { return false }
  finalizeCalibrationPoint(): void {}
  trainCalibration(): { accuracyPx: number } { return { accuracyPx: 0 } }
  clearData(): void {}
  async saveCalibration(): Promise<void> {}
  async predict(): Promise<{ x: number; y: number } | null> { return null }
  setLandmarkCallback(): void {}
  isFaceDetected(): boolean { return false }
  isReady(): boolean { return false }
  isRunning(): boolean { return false }
  isCalibrated(): boolean { return false }
  sleep(): void {}
  destroy(): void {}
}

const unavailableTracker = new EyeTracker()

export function useEyeTracking() {
  const getTracker = useCallback(() => unavailableTracker, [])
  const sleep = useCallback(() => {}, [])
  return { getTracker, sleep }
}

export async function checkCameraPermission(): Promise<CameraPermissionState> {
  return 'unavailable'
}

export function cameraIssue(): CameraIssue {
  return 'unsupported'
}

export async function testCamera(): Promise<CameraIssue | null> {
  return 'unsupported'
}

export async function requestCameraAccess(): Promise<boolean> {
  return false
}
