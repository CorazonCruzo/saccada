export type CameraPermissionState = 'granted' | 'denied' | 'prompt' | 'unavailable'

/**
 * Check current camera permission state without triggering a prompt.
 * Falls back to 'prompt' if Permissions API is not supported.
 */
export async function checkCameraPermission(): Promise<CameraPermissionState> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'unavailable'
  }

  try {
    const status = await navigator.permissions.query({ name: 'camera' as PermissionName })
    return status.state as CameraPermissionState
  } catch {
    // Permissions API not supported (e.g. Firefox for camera), assume prompt
    return 'prompt'
  }
}

export type CameraIssue = 'denied' | 'missing' | 'busy' | 'insecure' | 'unsupported' | 'startup'

export function cameraIssue(error: unknown): CameraIssue {
  const name = error instanceof Error || error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'missing'
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy'
  return 'startup'
}

/** Run from the user's click. A Permissions API result alone does not tell
 * us if the chosen camera can actually produce video. Never ask for audio. */
export async function testCamera(): Promise<CameraIssue | null> {
  if (window.isSecureContext === false) return 'insecure'
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported'
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
    for (const track of stream.getTracks()) track.stop()
    return null
  } catch (error) {
    return cameraIssue(error)
  }
}

export async function requestCameraAccess(): Promise<boolean> {
  return (await testCamera()) === null
}
