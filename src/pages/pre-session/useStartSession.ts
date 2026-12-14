import { useNavigate } from 'react-router-dom'
import { useSessionStore } from '@/entities/session'
import { useAudio } from '@/features/audio'
import { shouldCalibrate } from '@/features/calibration'
import { useEyeTracking } from '@/features/eye-tracking'

export function useStartSession() {
  const navigate = useNavigate()
  const audio = useAudio()
  const { getTracker } = useEyeTracking()

  return async () => {
    const { soundEnabled, eyeTrackingEnabled, calibratedAt, setSessionState } = useSessionStore.getState()
    if (soundEnabled) audio.init()
    const calibrate = eyeTrackingEnabled && await shouldCalibrate(true, calibratedAt, getTracker().isReady())
    setSessionState(calibrate ? 'calibrating' : 'countdown')
    navigate(calibrate ? '/calibration' : '/session')
  }
}
