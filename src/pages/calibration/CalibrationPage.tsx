import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSessionStore } from '@/entities/session'
import { CameraHelp, cameraIssue, useEyeTracking, type CameraIssue, type NormalizedLandmark } from '@/features/eye-tracking'
import {
  getCalibrationPoints, getValidationPoints, computeAccuracy, type CalibrationPoint,
  computeCameraPreviewLayout, isCalibrationViewportSupported, type CameraPreviewLayout,
} from '@/features/calibration'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'

type Phase = 'instructions' | 'calibrating' | 'validating' | 'validating-wait' | 'results'
type CalibrationMode = 'gaze' | 'click'

const CLICKS_PER_POINT = 5
const VALIDATION_GAZE_DELAY = 2000

// Gaze-only calibration: ~2s per point at ~20fps
const GAZE_SAMPLES_TARGET = 40
const GAZE_SAMPLE_INTERVAL_MS = 50
const GAZE_SETTLE_DELAY_MS = 800 // let eye fixate on new point before collecting
const GAZE_FIRST_POINT_DELAY_MS = 1500 // extra time for first point

// Face mesh: CSS size set via dvw/dvh, canvas pixel size resolved dynamically

// Iris center landmarks only (left=468, right=473)
const IRIS_CENTER_INDICES = new Set([468, 473])

// Eye contour landmarks for outline paths
const LEFT_EYE = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7]
const RIGHT_EYE = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249]
const EYE_INDICES = new Set([...LEFT_EYE, ...RIGHT_EYE, ...IRIS_CENTER_INDICES])

const SMOOTH_ALPHA = 0.5

/** Temporal smoothing: lerp positions with previous frame to reduce jitter */
function smoothLandmarks(
  current: NormalizedLandmark[],
  previous: NormalizedLandmark[] | null,
): NormalizedLandmark[] {
  if (!previous || previous.length !== current.length) {
    return current.map(lm => ({ x: lm.x, y: lm.y, z: lm.z }))
  }
  return current.map((lm, i) => ({
    x: previous[i].x * (1 - SMOOTH_ALPHA) + lm.x * SMOOTH_ALPHA,
    y: previous[i].y * (1 - SMOOTH_ALPHA) + lm.y * SMOOTH_ALPHA,
    z: previous[i].z * (1 - SMOOTH_ALPHA) + lm.z * SMOOTH_ALPHA,
  }))
}

/**
 * Draw face landmark dots on a canvas.
 * Unified pulse, depth-layered, iris centers highlighted.
 */
function drawFaceMesh(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  w: number,
  h: number,
  dpr: number,
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  // Nose tip Y as reference for fading lower-face points
  const noseY = landmarks[4].y
  const chinY = landmarks[152].y
  const lowerFaceStart = noseY - (chinY - noseY) * 0.1 // just above nose

  // All 478 points: 1px, warm white — skip eye area, fade nose/mouth zone
  for (let i = 0; i < landmarks.length; i++) {
    if (EYE_INDICES.has(i)) continue
    const lm = landmarks[i]
    const x = (1 - lm.x) * w
    const y = lm.y * h
    // Fade points in nose/mouth zone
    const opacity = lm.y > lowerFaceStart ? 0.1 : 0.35
    ctx.beginPath()
    ctx.arc(x, y, 1, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(240,230,211,${opacity})`
    ctx.fill()
  }

  // Eye contours: thin teal outline
  ctx.strokeStyle = 'rgba(46,196,182,0.5)'
  ctx.lineWidth = 1
  ctx.lineJoin = 'round'
  for (const eye of [LEFT_EYE, RIGHT_EYE]) {
    ctx.beginPath()
    for (let i = 0; i < eye.length; i++) {
      const lm = landmarks[eye[i]]
      const x = (1 - lm.x) * w
      const y = lm.y * h
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.stroke()
  }

  // Iris centers: small dot + soft glow
  for (const idx of [468, 473]) {
    const lm = landmarks[idx]
    const x = (1 - lm.x) * w
    const y = lm.y * h
    // Outer glow
    ctx.beginPath()
    ctx.arc(x, y, 10, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(46,196,182,0.1)'
    ctx.fill()
    // Mid glow
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(46,196,182,0.25)'
    ctx.fill()
    // Core dot
    ctx.beginPath()
    ctx.arc(x, y, 2.5, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(130,230,220,0.9)'
    ctx.fill()
  }
}

/** SVG ring for gaze-only progress around calibration dot */
function GazeProgressRing({ progress, size }: { progress: number; size: number }) {
  const r = size / 2 - 2
  const circumference = 2 * Math.PI * r
  const offset = circumference * (1 - progress)

  return (
    <svg
      width={size}
      height={size}
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      {/* Background ring */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(46,196,182,0.15)"
        strokeWidth={2}
      />
      {/* Progress arc */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(46,196,182,0.8)"
        strokeWidth={2}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset 60ms linear' }}
      />
    </svg>
  )
}

export default function CalibrationPage() {
  const navigate = useNavigate()
  const { setSessionState, setCalibratedAt, setEyeTracking, selectedPattern } = useSessionStore()
  const { getTracker, sleep } = useEyeTracking()
  const { t } = useTranslation()

  const [phase, setPhase] = useState<Phase>('instructions')
  const [calibrationMode] = useState<CalibrationMode>('gaze')
  const [pointIndex, setPointIndex] = useState(0)
  const [clickCount, setClickCount] = useState(0)
  const [points, setPoints] = useState<CalibrationPoint[]>([])
  const [validationPoints, setValidationPoints] = useState<CalibrationPoint[]>([])
  const [accuracy, setAccuracy] = useState<{ avgError: number; maxError: number } | null>(null)
  const [error, setError] = useState<CameraIssue | null>(null)
  const [loading, setLoading] = useState(false)
  const attempt = useRef(0)
  const transferring = useRef(false)
  const [gazeProgress, setGazeProgress] = useState(0)
  const [faceDetected, setFaceDetected] = useState(true)
  const [cursorHidden, setCursorHidden] = useState(false)
  const [viewportTooSmall, setViewportTooSmall] = useState(
    () => !isCalibrationViewportSupported(window.innerWidth, window.innerHeight),
  )
  const [cameraLayout, setCameraLayout] = useState<CameraPreviewLayout | null>(
    () => computeCameraPreviewLayout(window.innerWidth, window.innerHeight),
  )

  // Track viewport size for mobile stub + camera repositioning
  useEffect(() => {
    function onResize() {
      const w = window.innerWidth
      const h = window.innerHeight
      setViewportTooSmall(!isCalibrationViewportSupported(w, h))
      setCameraLayout(computeCameraPreviewLayout(w, h))
      setPoints(getCalibrationPoints(w, h))
      setValidationPoints(getValidationPoints(w, h))
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const validationRunId = useRef(0)
  const validationResults = useRef<Array<{ predicted: CalibrationPoint; actual: CalibrationPoint }>>([])
  const gazeSamplesRef = useRef<number>(0)
  const gazeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const cursorTimerRef = useRef(0)

  // Face mesh overlay
  const meshCanvasRef = useRef<HTMLCanvasElement>(null)
  const meshContainerRef = useRef<HTMLDivElement>(null)
  const landmarksRef = useRef<NormalizedLandmark[] | null>(null)
  const smoothedRef = useRef<NormalizedLandmark[] | null>(null)
  const meshRafRef = useRef(0)
  const meshVisibleRef = useRef(false)

  // Cursor auto-hide (same as session page: 3s inactivity)
  const resetCursor = useCallback(() => {
    setCursorHidden(false)
    clearTimeout(cursorTimerRef.current)
    cursorTimerRef.current = window.setTimeout(() => setCursorHidden(true), 3000)
  }, [])

  useEffect(() => {
    const isPointScreen = phase === 'calibrating' || phase === 'validating' || phase === 'validating-wait'
    if (!isPointScreen) {
      setCursorHidden(false)
      return
    }

    resetCursor()
    window.addEventListener('mousemove', resetCursor)
    window.addEventListener('touchstart', resetCursor)

    return () => {
      window.removeEventListener('mousemove', resetCursor)
      window.removeEventListener('touchstart', resetCursor)
      clearTimeout(cursorTimerRef.current)
    }
  }, [phase, resetCursor])

  // On mount: hide any leftover video from a previous session
  useEffect(() => {
    getTracker().showVideo(false)
  }, [getTracker])

  // Face mesh rendering loop
  useEffect(() => {
    const canvas = meshCanvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')!
    let prevW = 0
    let prevH = 0

    function render() {
      meshRafRef.current = requestAnimationFrame(render)

      // Resolve CSS size each frame (dvw/dvh may change on resize/rotate)
      const rect = canvas!.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      if (w !== prevW || h !== prevH) {
        canvas!.width = w * dpr
        canvas!.height = h * dpr
        prevW = w
        prevH = h
      }

      // Retry attaching video if not yet done (video element may appear async)
      if (meshVisibleRef.current && !videoAttachedRef.current) {
        const container = meshContainerRef.current
        const video = getTracker().getVideoElement()
        if (container && video) {
          video.style.cssText =
            'width:100%;height:100%;object-fit:cover;border-radius:12px;' +
            'transform:scaleX(-1);' +
            'filter:brightness(0.85) saturate(0.5) contrast(0.9);' +
            'position:absolute;top:0;left:0;opacity:1;pointer-events:none;'
          container.insertBefore(video, container.firstChild)
          videoAttachedRef.current = true
        }
      }

      const lms = landmarksRef.current
      if (!lms || !meshVisibleRef.current) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, w, h)
        smoothedRef.current = null
        return
      }
      const smoothed = smoothLandmarks(lms, smoothedRef.current)
      smoothedRef.current = smoothed
      drawFaceMesh(ctx, smoothed, w, h, dpr)
    }

    meshRafRef.current = requestAnimationFrame(render)
    return () => cancelAnimationFrame(meshRafRef.current)
  }, [viewportTooSmall, getTracker])

  // Generate points on mount
  useEffect(() => {
    setPoints(getCalibrationPoints(window.innerWidth, window.innerHeight))
    setValidationPoints(getValidationPoints(window.innerWidth, window.innerHeight))
  }, [])

  // Show/hide face mesh + video preview
  const videoAttachedRef = useRef(false)

  const attachVideo = useCallback(() => {
    if (videoAttachedRef.current) return
    const container = meshContainerRef.current
    const video = getTracker().getVideoElement()
    if (!container || !video) return
    video.style.cssText =
      'width:100%;height:100%;object-fit:cover;border-radius:12px;' +
      'transform:scaleX(-1);' +
      'filter:brightness(0.85) saturate(0.5) contrast(0.9);' +
      'position:absolute;top:0;left:0;opacity:1;pointer-events:none;'
    container.insertBefore(video, container.firstChild)
    videoAttachedRef.current = true
  }, [getTracker])

  const detachVideo = useCallback(() => {
    if (!videoAttachedRef.current) return
    const container = meshContainerRef.current
    const video = getTracker().getVideoElement()
    if (video && video.parentElement === container) {
      document.body.appendChild(video)
      video.style.cssText =
        'position:fixed;top:50%;left:50%;transform:translate(-50%,-55%);' +
        'width:480px;height:360px;z-index:50;opacity:0;pointer-events:none;' +
        'border-radius:8px;object-fit:cover;'
    }
    videoAttachedRef.current = false
  }, [getTracker])

  const setMeshVisible = useCallback((visible: boolean) => {
    meshVisibleRef.current = visible
    if (visible) {
      attachVideo() // try now; render loop retries if video not ready yet
    } else {
      detachVideo()
    }
  }, [attachVideo, detachVideo])

  // ── Gaze-only calibration: auto-collect samples ──
  const stopGazeCollection = useCallback(() => {
    if (gazeIntervalRef.current) {
      clearInterval(gazeIntervalRef.current)
      gazeIntervalRef.current = null
    }
  }, [])

  // Only a completed calibration hands a live stream to the session.
  useEffect(() => () => {
    attempt.current++
    getTracker().setLandmarkCallback(null)
    if (!transferring.current) sleep()
  }, [getTracker, sleep])

  useEffect(() => {
    if (!viewportTooSmall) return
    attempt.current++
    validationRunId.current++
    stopGazeCollection()
    setMeshVisible(false)
    getTracker().setLandmarkCallback(null)
    sleep()
    setLoading(false)
    setPhase('instructions')
  }, [viewportTooSmall, stopGazeCollection, setMeshVisible, getTracker, sleep])

  const advancePoint = useCallback((currentIdx: number, pts: CalibrationPoint[]) => {
    const tracker = getTracker()
    const pt = pts[currentIdx]
    tracker.finalizeCalibrationPoint(pt.x, pt.y)

    const nextIndex = currentIdx + 1
    if (nextIndex >= pts.length) {
      tracker.trainCalibration()
      setPhase('validating')
      setPointIndex(0)
      setGazeProgress(0)
      gazeSamplesRef.current = 0
      validationResults.current = []
    } else {
      setPointIndex(nextIndex)
      setGazeProgress(0)
      gazeSamplesRef.current = 0
    }
  }, [getTracker])

  // Start/restart gaze collection when point changes (gaze mode only)
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (phase !== 'calibrating' || calibrationMode !== 'gaze') return

    stopGazeCollection()
    if (settleTimerRef.current) { clearTimeout(settleTimerRef.current); settleTimerRef.current = null }
    gazeSamplesRef.current = 0
    setGazeProgress(0)

    const tracker = getTracker()
    const pt = points[pointIndex]
    if (!pt) return

    // First point needs extra time (user just entered calibration screen)
    const delay = pointIndex === 0 ? GAZE_FIRST_POINT_DELAY_MS : GAZE_SETTLE_DELAY_MS
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null
      gazeIntervalRef.current = setInterval(() => {
        const captured = tracker.recordCalibrationPoint(pt.x, pt.y)
        if (captured) {
          setFaceDetected(true)
          gazeSamplesRef.current++
          setGazeProgress(gazeSamplesRef.current / GAZE_SAMPLES_TARGET)

          if (gazeSamplesRef.current >= GAZE_SAMPLES_TARGET) {
            stopGazeCollection()
            advancePoint(pointIndex, points)
          }
        } else {
          setFaceDetected(false)
        }
      }, GAZE_SAMPLE_INTERVAL_MS)
    }, delay)

    return () => {
      if (settleTimerRef.current) { clearTimeout(settleTimerRef.current); settleTimerRef.current = null }
      stopGazeCollection()
    }
  }, [phase, calibrationMode, pointIndex, points, getTracker, stopGazeCollection, advancePoint])

  // Start tracker when entering calibration
  async function startTracker() {
    const id = ++attempt.current
    setError(null)
    setLoading(true)
    try {
      const tracker = getTracker()
      await tracker.start(() => {})
      if (attempt.current !== id) return
      setCalibratedAt(null)
      setPointIndex(0)
      setGazeProgress(0)
      gazeSamplesRef.current = 0
      tracker.clearData()
      tracker.setLandmarkCallback((lms) => {
        landmarksRef.current = lms
      })
      setMeshVisible(true)
      setPhase('calibrating')
    } catch (err) {
      if (attempt.current !== id) return
      sleep()
      setError(cameraIssue(err))
    } finally {
      if (attempt.current === id) setLoading(false)
    }
  }

  // Handle click on calibration point (click mode only)
  function handlePointClick() {
    if (calibrationMode !== 'click') return
    const tracker = getTracker()
    const pt = points[pointIndex]
    tracker.recordCalibrationPoint(pt.x, pt.y)

    const nextClick = clickCount + 1
    if (nextClick >= CLICKS_PER_POINT) {
      tracker.finalizeCalibrationPoint(pt.x, pt.y)
      const nextIndex = pointIndex + 1
      if (nextIndex >= points.length) {
        tracker.trainCalibration()
        setPhase('validating')
        setPointIndex(0)
        setClickCount(0)
        validationResults.current = []
      } else {
        setPointIndex(nextIndex)
        setClickCount(0)
      }
    } else {
      setClickCount(nextClick)
    }
  }

  // Validation: auto-read prediction after a delay

  useEffect(() => {
    if (phase !== 'validating') return

    const runId = ++validationRunId.current

    const timer = setTimeout(async () => {
      if (runId !== validationRunId.current) return

      setPhase('validating-wait')
      const tracker = getTracker()
      const actual = validationPoints[pointIndex]

      const samples: CalibrationPoint[] = []
      for (let i = 0; i < 5; i++) {
        try {
          const predicted = await Promise.race([
            tracker.predict(),
            new Promise<null>(r => setTimeout(() => r(null), 2000)),
          ])
          if (predicted) {
            samples.push({ x: predicted.x, y: predicted.y })
          }
        } catch {
          break
        }
        await new Promise(r => setTimeout(r, 150))
      }

      if (runId !== validationRunId.current) return

      if (samples.length > 0) {
        const avgX = samples.reduce((s, p) => s + p.x, 0) / samples.length
        const avgY = samples.reduce((s, p) => s + p.y, 0) / samples.length
        validationResults.current.push({
          predicted: { x: avgX, y: avgY },
          actual,
        })
      }

      const nextIndex = pointIndex + 1
      if (nextIndex >= validationPoints.length) {
        setMeshVisible(false)
        getTracker().setLandmarkCallback(null)
        const acc = computeAccuracy(validationResults.current)
        setAccuracy(acc)
        setPhase('results')
      } else {
        setPointIndex(nextIndex)
        setPhase('validating')
      }
    }, VALIDATION_GAZE_DELAY)

    return () => clearTimeout(timer)
  }, [phase, pointIndex, validationPoints, getTracker, setMeshVisible])

  async function handleContinue() {
    const tracker = getTracker()
    setMeshVisible(false)
    tracker.showVideo(false)
    tracker.setLandmarkCallback(null)
    stopGazeCollection()
    const id = attempt.current
    await tracker.saveCalibration()
    if (id !== attempt.current) return
    transferring.current = true
    setCalibratedAt(Date.now())
    setSessionState('countdown')
    navigate('/session', { replace: true })
  }

  function handleRecalibrate() {
    const tracker = getTracker()
    tracker.clearData()
    tracker.setLandmarkCallback((lms) => {
      landmarksRef.current = lms
    })
    setMeshVisible(true)
    setPointIndex(0)
    setClickCount(0)
    setGazeProgress(0)
    gazeSamplesRef.current = 0
    setAccuracy(null)
    validationResults.current = []
    setPhase('calibrating')
  }

  function continueWithoutCamera() {
    setEyeTracking(false)
    setSessionState('countdown')
    navigate('/session', { replace: true })
  }

  function handleCancel() {
    stopGazeCollection()
    getTracker().setLandmarkCallback(null)
    setMeshVisible(false)
    sleep()
    setSessionState('idle')
    navigate('/', { replace: true })
  }

  const currentPoint = phase === 'calibrating' ? points[pointIndex]
    : (phase === 'validating' || phase === 'validating-wait') ? validationPoints[pointIndex]
    : null

  const showMesh = phase === 'calibrating' || phase === 'validating' || phase === 'validating-wait'
  const isValidation = phase === 'validating' || phase === 'validating-wait'

  // Calibration / validation derived values
  const totalPoints = isValidation ? validationPoints.length : points.length
  const progress = `${pointIndex + 1} / ${totalPoints}`
  const dotSize = 40

  // Results derived values
  const noData = accuracy ? !isFinite(accuracy.avgError) : true
  const level = !accuracy ? 'low'
    : noData ? 'low'
    : accuracy.avgError < 150 ? 'excellent'
    : accuracy.avgError < 300 ? 'sufficient'
    : 'low'
  const colorClass = level === 'excellent' ? 'text-teal'
    : level === 'sufficient' ? 'text-turmeric'
    : 'text-lotus'
  const labelMap = { excellent: t.calibration.excellent, sufficient: t.calibration.good, low: t.calibration.low }

  // Mobile stub
  if (viewportTooSmall) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center-safe overflow-y-auto bg-bg-canvas px-6 py-5">
        <h1 className="font-heading text-2xl font-bold text-text-bright">{t.calibration.smallScreenTitle}</h1>
        <p className="mt-4 max-w-sm text-center font-body text-sm font-light text-text-muted">
          {t.calibration.smallScreenMessage}
        </p>
        <Button className="mt-6" onClick={continueWithoutCamera}>{t.history.cameraOff}</Button>
        <Button className="mt-2" variant="outline" onClick={handleCancel}>
          {t.calibration.backToHome}
        </Button>
      </div>
    )
  }

  return (
    <>
      {/* Face mesh + video preview container */}
      <div
        ref={meshContainerRef}
        style={{
          position: 'fixed',
          left: cameraLayout ? cameraLayout.x : 0,
          top: cameraLayout ? cameraLayout.y : 0,
          width: cameraLayout ? cameraLayout.width : 280,
          height: cameraLayout ? cameraLayout.height : 210,
          zIndex: 5,
          pointerEvents: 'none',
          borderRadius: 12,
          border: '1px solid rgba(46,196,182,0.15)',
          overflow: 'hidden',
          display: showMesh && cameraLayout ? 'block' : 'none',
        }}
      >
        <canvas
          ref={meshCanvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 1,
          }}
        />
      </div>

      {/* Error screen */}
      {error ? (
        <div className="fixed inset-0 flex flex-col items-center justify-center-safe overflow-y-auto bg-bg-canvas px-6 py-5">
          <div className="max-w-md"><CameraHelp issue={error} retry={startTracker} /></div>
          <Button className="mt-6" onClick={continueWithoutCamera}>{t.history.cameraOff}</Button>
          <Button variant="outline" className="mt-2" onClick={handleCancel}>{t.calibration.backToHome}</Button>
        </div>

      /* Instructions */
      ) : phase === 'instructions' ? (
        <div className="fixed inset-0 flex flex-col items-center justify-center-safe overflow-y-auto bg-bg-canvas px-6 py-5">
          <h1 className="font-heading text-2xl font-bold text-text-bright">{t.calibration.title}</h1>
          <div className="mt-6 max-w-md space-y-4 text-center font-body text-sm font-light leading-relaxed text-text-muted">
            <p>{t.calibration.intro}</p>
            <div className="rounded-lg bg-bg-surface/50 px-4 py-3 text-left">
              <p className="font-heading text-xs tracking-widest text-turmeric uppercase">{t.calibration.howItWorks}</p>
              <ol className="mt-2 list-inside list-decimal space-y-1 text-text-muted">
                <li><strong className="text-text-bright">{t.calibration.step1}</strong></li>
                <li>{t.calibration.step2Gaze}</li>
                <li>{t.calibration.step3}</li>
              </ol>
            </div>
            <div className="rounded-lg bg-bg-surface/50 px-4 py-3 text-left">
              <p className="font-heading text-xs tracking-widest text-turmeric uppercase">{t.calibration.forBestResults}</p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-text-muted">
                <li>{t.calibration.tip1}</li>
                <li>{t.calibration.tip2}</li>
                <li>{t.calibration.tip3}</li>
                <li>{t.calibration.tip4}</li>
              </ul>
            </div>
          </div>
          <div className="mt-8 flex gap-3">
            <Button variant="outline" onClick={handleCancel}>{t.common.cancel}</Button>
            <Button size="lg" disabled={loading} onClick={startTracker}>
              {loading ? t.gaze.waiting : t.calibration.begin}
            </Button>
          </div>
        </div>

      /* Results */
      ) : phase === 'results' && accuracy ? (
        <div className="fixed inset-0 flex flex-col items-center justify-center-safe overflow-y-auto bg-bg-canvas px-6 py-5">
          <h1 className="font-heading text-2xl font-bold text-text-bright">{t.calibration.complete}</h1>
          <div className="mt-6 space-y-2 text-center">
            {noData ? (
              <p className="font-body text-sm text-lotus">{t.calibration.noGazeData}</p>
            ) : (
              <>
                <p className="font-body text-sm text-text-muted">
                  {t.calibration.avgError}: <span className={`font-heading ${colorClass}`}>
                    {Math.round(accuracy.avgError)}px
                  </span>
                </p>
                <p className="font-body text-sm text-text-muted">
                  {t.calibration.accuracy}: <span className={`font-heading font-bold ${colorClass}`}>
                    {labelMap[level]}
                  </span>
                </p>
              </>
            )}
            {level === 'excellent' && !noData && (
              <p className="mt-2 font-body text-xs font-light text-teal/70">
                {selectedPattern.trajectory === 'fixation' ? t.gaze.still : t.calibration.adaptiveNote}
              </p>
            )}
            {level === 'sufficient' && !noData && (
              <p className="mt-2 max-w-sm font-body text-xs font-light text-text-dim">
                {t.calibration.goodNote}
              </p>
            )}
            {(level === 'low' || noData) && (
              <p className="mt-2 max-w-sm font-body text-xs font-light text-text-dim">
                {t.calibration.lowNote}
              </p>
            )}
          </div>
          <div className="mt-8 flex gap-3">
            <Button variant="outline" onClick={handleRecalibrate}>{t.sessionSettings.recalibrate}</Button>
            {noData && <Button onClick={continueWithoutCamera}>{t.history.cameraOff}</Button>}
            {!noData && <Button size="lg" onClick={handleContinue}>{t.calibration.continueToSession}</Button>}
          </div>
        </div>

      /* Calibration / Validation point screen */
      ) : (
        <div className={`fixed inset-0 bg-bg-canvas session-cursor ${cursorHidden ? 'session-cursor-hidden' : ''}`}>
          {/* Progress */}
          <div className="absolute inset-x-0 top-4 z-20 flex items-center justify-center gap-4">
            <span className="font-heading text-xs tracking-widest text-text-dim uppercase">
              {isValidation ? t.calibration.validationLabel : t.calibration.calibrationLabel}
            </span>
            <span className="font-heading text-sm text-turmeric">{progress}</span>
            {!isValidation && calibrationMode === 'click' && (
              <span className="font-body text-xs text-text-dim">
                ({clickCount}/{CLICKS_PER_POINT} {t.calibration.clicks})
              </span>
            )}
          </div>

          {/* Face not detected warning (gaze mode) */}
          {phase === 'calibrating' && calibrationMode === 'gaze' && !faceDetected && (
            <div className="absolute inset-x-0 top-14 z-20 flex justify-center">
              <p className="animate-pulse font-body text-xs font-light text-lotus">
                {t.calibration.faceNotDetected}
              </p>
            </div>
          )}

          {/* Validation hint */}
          {isValidation && (
            <div className="absolute inset-x-0 bottom-16 z-20 flex justify-center">
              <p className="font-body text-xs font-light text-text-dim">
                {phase === 'validating-wait' ? t.calibration.readingGaze : t.calibration.lookAtDot}
              </p>
            </div>
          )}

          {/* Cancel */}
          <div className="absolute bottom-4 inset-x-0 z-20 flex justify-center">
            <Button variant="outline" size="sm" onClick={handleCancel}>{t.common.cancel}</Button>
          </div>

          {/* The target point */}
          {currentPoint && (
            <button
              onClick={!isValidation && calibrationMode === 'click' ? handlePointClick : undefined}
              className="absolute z-10"
              style={{
                left: currentPoint.x - dotSize / 2,
                top: currentPoint.y - dotSize / 2,
                width: dotSize,
                height: dotSize,
                cursor: 'inherit',
              }}
              aria-label={`${isValidation ? t.calibration.validationLabel : t.calibration.calibrationLabel} point ${pointIndex + 1}`}
            >
              {/* Gaze progress ring (gaze mode, calibration phase only) */}
              {phase === 'calibrating' && calibrationMode === 'gaze' && (
                <GazeProgressRing progress={gazeProgress} size={dotSize} />
              )}
              <span
                className={`block rounded-full shadow-[0_0_16px_rgba(196,149,106,0.5)] transition-transform ${
                  phase === 'validating-wait'
                    ? 'animate-pulse bg-turmeric'
                    : calibrationMode === 'click' && !isValidation
                      ? 'bg-saffron hover:scale-110'
                      : 'bg-saffron'
                }`}
                style={{ width: 20, height: 20, margin: '10px auto' }}
              />
            </button>
          )}
        </div>
      )}
    </>
  )
}
