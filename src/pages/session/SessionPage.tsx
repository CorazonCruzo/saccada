import { FireSelector } from '@/features/animation'
import { isAtlantis } from '@/shared/config/edition'
import { useState, useEffect, useRef, useCallback } from 'react'
import { AudioLines, Bell, Headphones, Pause, Play, Info, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useSessionStore } from '@/entities/session'
import { SessionPlayer } from '@/widgets/session-player'
import { PatternInfoDialog } from '@/widgets/pattern-picker'
import { useAudio, detectPhaseTransition } from '@/features/audio'
import {
  acquireKeepAwake,
  enterPracticeDisplay,
  exitPracticeDisplay,
  subscribeBackground,
  triggerEyesCloseHaptic,
  triggerEyesOpenHaptic,
} from '@/platform'
import {
  useEyeTracking, CameraHelp, cameraIssue, type CameraIssue,
  GazeLog,
  createAdaptiveSpeedState,
  updateAdaptiveSpeed,
} from '@/features/eye-tracking'
import { MIN_SESSION_MS, SessionRecorder } from '@/features/session-history'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import { formatTimer } from '@/shared/lib/format'
import { ContextualHint } from '@/shared/ui/contextual-hint'
import { Mandala } from '@/shared/ui/ornaments'
import { isDesktop, isMobile, isPortrait } from '@/shared/lib/hints'

type SessionPhase = 'countdown' | 'active' | 'paused' | 'cooldown'

/** Sessions shorter than this are discarded (not saved) */
export const MIN_SESSION_DURATION_MS = MIN_SESSION_MS

function toggleFullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen()
  } else {
    void document.documentElement.requestFullscreen?.()
  }
}

export default function SessionPage() {
  const {
    selectedPattern,
    speed,
    volume,
    soundEnabled,
    bellsOnly,
    hapticEnabled,
    guidedMode,
    sessionDuration,
    visualScale,
    backgroundPattern,
    backgroundRotation,
    setSessionState,
    setEyeTracking,
    setLastSession,
  } = useSessionStore()

  const navigate = useNavigate()
  const audioEngine = useAudio()
  const { getTracker, sleep: sleepTracker } = useEyeTracking()
  const eyeTrackingEnabled = useSessionStore((s) => s.eyeTrackingEnabled)
  const { t, tp, showDevanagari } = useTranslation()

  const patternTrans = tp(selectedPattern.id)

  // Local session lifecycle
  const [phase, setPhase] = useState<SessionPhase>('countdown')
  const [countdown, setCountdown] = useState(3)
  const [elapsed, setElapsed] = useState(0)
  const [hudVisible, setHudVisible] = useState(true)
  const [currentInstruction, setCurrentInstruction] = useState<string | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const [guideVisible, setGuideVisible] = useState(true)

  // Refs for accurate timing
  const activeStartRef = useRef(0)
  const accumulatedRef = useRef(0)
  const hudTimerRef = useRef(0)
  const audioStartedRef = useRef(false)
  const phaseRef = useRef(phase)
  useEffect(() => { phaseRef.current = phase }, [phase])
  const lastPhaseIndexRef = useRef(-1)
  const phaseTransitionStateRef = useRef({ lastPhaseType: null as 'movement' | 'fixation' | 'eyes-closed' | null })

  const [recorder] = useState(() => new SessionRecorder())

  // Adaptive speed + gaze logging
  const gazeLogRef = useRef(new GazeLog())
  const adaptiveStateRef = useRef(createAdaptiveSpeedState())
  const adaptiveMultiplierRef = useRef(1.0)
  const dotPosRef = useRef({ x: 0, y: 0, w: 0, h: 0 })
  const gazeRef = useRef<{ x: number; y: number } | null>(null)
  const gazeCountRef = useRef(0)

  const [cameraAttempt, setCameraAttempt] = useState(0)
  const [cameraStatus, setCameraStatus] = useState<CameraIssue | 'ready' | 'loading'>('loading')
  const waitingForCamera = eyeTrackingEnabled && cameraStatus !== 'ready'

  // A saved calibration may outlive the browser's camera permission.
  useEffect(() => {
    if (!eyeTrackingEnabled) return

    const tracker = getTracker()
    let cancelled = false
    gazeCountRef.current = 0

    tracker.start((point) => {
      gazeCountRef.current++
      gazeRef.current = { x: point.x, y: point.y }

      const { w, h, x: dotX, y: dotY } = dotPosRef.current

      // Skip gaze recording and adaptive speed during eyes-closed phases:
      // eyes are closed, so gaze data is noise
      if (phaseTransitionStateRef.current.lastPhaseType === 'eyes-closed') return

      // Only record gaze when animation is active and dot position is initialized
      if (phaseRef.current === 'active' && w > 0) {
        gazeLogRef.current.record({ ...point, dotX, dotY })
      }
      const m = updateAdaptiveSpeed(
        adaptiveStateRef.current,
        point.t,
        { x: point.x, y: point.y, t: point.t },
        dotX,
        dotY,
        w,
        h,
      )
      adaptiveMultiplierRef.current = m

    }).then(() => {
      if (!cancelled) setCameraStatus('ready')
    }).catch((err) => {
      if (cancelled) return
      sleepTracker()
      setCameraStatus(cameraIssue(err))
    })
    return () => {
      cancelled = true
      sleepTracker()
    }
  }, [eyeTrackingEnabled, getTracker, sleepTracker, cameraAttempt])

  // -- Countdown --
  useEffect(() => {
    if (phase !== 'countdown' || waitingForCamera) return
    setSessionState('countdown')

    const timer = setTimeout(() => {
      if (countdown <= 1) setPhase('active')
      else setCountdown(c => c - 1)
    }, 1000)
    return () => clearTimeout(timer)
  }, [phase, countdown, setSessionState, waitingForCamera])

  // An interrupted session stays paused until the user explicitly resumes it.
  useEffect(() => {
    if (phase !== 'active') return
    const pauseNow = () => setPhase('paused')
    const unsubscribeBg = subscribeBackground(pauseNow)
    if (document.hidden) queueMicrotask(pauseNow)
    const releaseWake = acquireKeepAwake()
    const wantsLandscape = selectedPattern.trajectory === 'horizontal' || selectedPattern.trajectory === 'diagonal'
    void enterPracticeDisplay(wantsLandscape)
    return () => {
      unsubscribeBg()
      releaseWake()
      void exitPracticeDisplay()
    }
  }, [phase, selectedPattern.trajectory])

  // -- Audio start when entering active --
  useEffect(() => {
    if (phase !== 'active') return
    setSessionState('active')

    if (!audioStartedRef.current) {
      if (soundEnabled) {
        audioEngine.init()
        audioEngine.setVolume((volume / 100) ** 2)
        audioEngine.start(selectedPattern.audioConfig, bellsOnly)
      }
      audioStartedRef.current = true
      activeStartRef.current = performance.now()
    } else {
      activeStartRef.current = performance.now()
      if (soundEnabled) {
        audioEngine.resume()
      }
    }
  }, [phase, soundEnabled, bellsOnly, audioEngine, volume, selectedPattern.audioConfig, setSessionState])

  // -- The record exists from the first second --
  useEffect(() => {
    if (phase !== 'active' || recorder.startedAt) return
    recorder.start({
      patternId: selectedPattern.id,
      patternName: patternTrans.name,
      elapsed: 0,
      completed: false,
      timestamp: Date.now(),
      speed,
      visualScale,
    })
  }, [phase, recorder, selectedPattern.id, patternTrans.name, speed, visualScale])

  // Left with the browser's back button, without the cooldown.
  useEffect(() => () => {
    if (phaseRef.current === 'cooldown') return
    const running = phaseRef.current === 'active' ? performance.now() - activeStartRef.current : 0
    recorder.finish({ elapsed: accumulatedRef.current + running })
  }, [recorder])

  // -- Audio pause --
  useEffect(() => {
    if (phase !== 'paused') return
    setSessionState('paused')

    accumulatedRef.current += performance.now() - activeStartRef.current
    recorder.pause(accumulatedRef.current)
    if (soundEnabled) {
      audioEngine.pause()
    }
  }, [phase, soundEnabled, audioEngine, setSessionState, recorder])

  // -- Elapsed timer --
  useEffect(() => {
    if (phase !== 'active') return

    const interval = setInterval(() => {
      const currentElapsed = accumulatedRef.current + (performance.now() - activeStartRef.current)
      setElapsed(currentElapsed)
      recorder.progress(currentElapsed)

      if (sessionDuration > 0 && currentElapsed >= sessionDuration) {
        accumulatedRef.current = currentElapsed
        setPhase('cooldown')
      }
    }, 200)

    return () => clearInterval(interval)
  }, [phase, sessionDuration, recorder])

  // -- Cooldown -> Results --
  useEffect(() => {
    if (phase !== 'cooldown') return
    setSessionState('cooldown')
    audioEngine.stop()
    if (eyeTrackingEnabled) sleepTracker()

    const finalElapsed = accumulatedRef.current

    // Discard sessions too short to be meaningful (e.g., quit during countdown)
    if (finalElapsed < MIN_SESSION_DURATION_MS) {
      recorder.finish({ elapsed: finalElapsed })
      const timer = setTimeout(() => {
        setSessionState('idle')
        navigate('/', { replace: true })
      }, 1000)
      return () => clearTimeout(timer)
    }

    const gazePoints = gazeLogRef.current.getPoints()
    const result = {
      patternId: selectedPattern.id,
      patternName: patternTrans.name,
      elapsed: Math.round(finalElapsed),
      completed: sessionDuration === 0 || finalElapsed >= sessionDuration,
      timestamp: recorder.startedAt,
      gazePoints: gazePoints.length > 0 ? gazePoints : undefined,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      speed: useSessionStore.getState().speed,
      visualScale: useSessionStore.getState().visualScale,
    }
    recorder.finish(result)

    const timer = setTimeout(() => {
      setLastSession({ ...result, dbId: recorder.id })
      setSessionState('reflection')
      navigate('/reflection', { replace: true })
    }, 3000)

    return () => clearTimeout(timer)
  }, [phase, audioEngine, sessionDuration, selectedPattern, patternTrans.name, setLastSession, setSessionState, navigate, eyeTrackingEnabled, sleepTracker, recorder])

  // -- HUD auto-hide --
  const resetHud = useCallback(() => {
    setHudVisible(true)
    clearTimeout(hudTimerRef.current)
    hudTimerRef.current = window.setTimeout(() => setHudVisible(false), 3000)
  }, [])

  useEffect(() => {
    if (phase !== 'active') return

    const timer = window.setTimeout(resetHud, 0)
    window.addEventListener('mousemove', resetHud)
    window.addEventListener('touchstart', resetHud)
    window.addEventListener('focusin', resetHud)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('mousemove', resetHud)
      window.removeEventListener('touchstart', resetHud)
      window.removeEventListener('focusin', resetHud)
      clearTimeout(hudTimerRef.current)
    }
  }, [phase, resetHud])

  // -- Guided mode instructions (synced with animation loop via onFrame callback) --

  useEffect(() => {
    if (!guidedMode || phase !== 'active') {
      lastPhaseIndexRef.current = -1
    }
  }, [guidedMode, phase])

  // -- Keyboard shortcuts --
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (infoOpen || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      const p = phaseRef.current
      switch (e.key) {
        case ' ':
          if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
          e.preventDefault()
          if (p === 'active') setPhase('paused')
          else if (p === 'paused') setPhase('active')
          break
        case 'Escape':
          if (p === 'cooldown') break
          if (p === 'active') {
            accumulatedRef.current += performance.now() - activeStartRef.current
          }
          setPhase('cooldown')
          break
        case 'f':
        case 'F':
          toggleFullscreen()
          break
        case 'i':
        case 'I':
          if (p === 'active') {
            setPhase('paused')
            setInfoOpen(true)
          }
          break
        case 'g':
        case 'G':
          setGuideVisible((v) => !v)
          break
        case '+':
        case '=':
          useSessionStore.getState().setVisualScale(useSessionStore.getState().visualScale + 0.1)
          break
        case '-':
        case '_':
          useSessionStore.getState().setVisualScale(useSessionStore.getState().visualScale - 0.1)
          break
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [infoOpen])

  // -- Cleanup on unmount --
  useEffect(() => {
    return () => {
      audioEngine.stop()
      clearTimeout(hudTimerRef.current)
    }
  }, [audioEngine])

  // -- Handlers --

  function handlePause() {
    if (phase === 'active') setPhase('paused')
  }

  function handleResume() {
    if (infoOpen) setInfoOpen(false)
    if (phase === 'paused') setPhase('active')
  }

  function handleStop() {
    if (phase === 'active') {
      accumulatedRef.current += performance.now() - activeStartRef.current
    }
    setPhase('cooldown')
  }

  // Track dot position for adaptive speed + sync guided instruction with animation phase
  const handleDotMove = useCallback((dotX: number, dotY: number, canvasW: number, canvasH: number, phaseIndex: number, phaseType: 'movement' | 'fixation' | 'eyes-closed') => {
    dotPosRef.current = { x: dotX, y: dotY, w: canvasW, h: canvasH }
    if (guidedMode && phaseIndex !== lastPhaseIndexRef.current) {
      lastPhaseIndexRef.current = phaseIndex
      let text = patternTrans.phases[phaseIndex] ?? null
      // Strip bell references when sound is off (bell won't play)
      if (text && !soundEnabled) {
        text = text.replace(/^(?:Колокольчик|Bell|Campana) — /i, '')
          .replace(/ Следующий колокольчик — сигнал открыть глаза\./, '')
          .replace(/ Колокольчик подскажет, когда открыть глаза\./, '')
          .replace(/ The next bell means open your eyes\./, '')
          .replace(/ The bell will signal when to open\./, '')
          .replace(/ La siguiente campana es la señal para abrir los ojos\./, '')
          .replace(/ La campana te indicará cuándo abrir\./, '')
      }
      setCurrentInstruction(text)
    }
    // Eyes-closed transitions: singing bowl and vibration work independently,
    // so the signal to open the eyes still arrives with the sound off.
    const signal = detectPhaseTransition(phaseTransitionStateRef.current, phaseType)
    if (signal && soundEnabled) {
      audioEngine.strikePhaseTransition(signal)
    }
    if (signal && hapticEnabled) {
      if (signal === 'close') triggerEyesCloseHaptic()
      else triggerEyesOpenHaptic()
    }
  }, [guidedMode, patternTrans, soundEnabled, hapticEnabled, audioEngine])

  // Speed multiplier applied directly in animation loop via ref (no React render lag)

  const isStopwatch = sessionDuration === 0
  const remaining = Math.max(0, sessionDuration - elapsed)

  if (phase === 'countdown' && waitingForCamera) {
    return (
      <div className="session-intro fixed inset-0 grid overflow-y-auto bg-bg-canvas p-6">
        <div className="m-auto max-w-md text-center">
          {cameraStatus === 'loading' ? <p role="status">{t.gaze.waiting}</p> :
            <CameraHelp issue={cameraStatus} retry={() => {
              setCameraStatus('loading')
              setCameraAttempt(value => value + 1)
            }} />}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={handleStop}>{t.common.cancel}</Button>
            <Button onClick={() => setEyeTracking(false)}>{t.history.cameraOff}</Button>
          </div>
        </div>
      </div>
    )
  }

  // -- Countdown screen --
  if (phase === 'countdown') {
    return (
      <div className="session-intro fixed inset-0 z-50 grid place-items-center bg-bg-canvas">
        <ContextualHint id="hint_session_controls" show={isDesktop()} timeoutMs={2200} />
        <ContextualHint id="hint_landscape_mobile" show={isMobile() && isPortrait() && !!selectedPattern.cycleDuration} timeoutMs={2200} />
        <button className="absolute top-4 right-4 z-10 grid size-11 cursor-pointer place-items-center rounded-full border border-border-ornament text-text-muted"
          aria-label={t.common.cancel} onClick={handleStop}><X size={19} /></button>
        <div className="count-ring">
          <Mandala />
          <span key={countdown} className="font-display">{countdown}</span>
        </div>
        <p className="absolute inset-x-16 top-[8%] text-center font-display text-xl text-text-bright">
          {patternTrans.name}
        </p>
      </div>
    )
  }

  // -- Cooldown screen --
  if (phase === 'cooldown') {
    return (
      <div className="session-intro fixed inset-0 z-50 bg-bg-canvas session-cursor session-cursor-hidden">
        <div className="absolute inset-0 grid place-items-center">
          <p className="font-display text-2xl text-text-bright">
            {t.session.sessionComplete}
          </p>
        </div>
      </div>
    )
  }

  // -- Active / Paused session --
  return (
    <div className={`session-stage fixed inset-0 z-50 session-cursor ${!hudVisible && phase === 'active' ? 'session-cursor-hidden' : ''}`}>
      <SessionPlayer
        className={backgroundPattern === 'zen' ? undefined : 'session-field'}
        pattern={selectedPattern}
        isPlaying={phase === 'active'}
        speed={speed}
        speedMultiplierRef={adaptiveMultiplierRef}
        visualScale={visualScale}
        backgroundPattern={backgroundPattern}
        backgroundRotation={backgroundRotation}
        audioEngine={audioEngine}
        soundEnabled={soundEnabled}
        hapticEnabled={hapticEnabled}
        onDotMove={handleDotMove}
      />

      {/* Guided instruction: always visible (independent of HUD) */}
      {phase === 'active' && guidedMode && guideVisible && currentInstruction && (
        <div className="pointer-events-none absolute inset-x-0 bottom-20 z-10 flex justify-center px-8">
          <p className="max-w-lg rounded-lg bg-bg-canvas/70 px-6 py-3 text-center font-body text-base font-light leading-relaxed text-text-bright/90 backdrop-blur-sm sm:text-lg">
            {currentInstruction}
          </p>
        </div>
      )}

      {/* HUD overlay */}
      <div
        className={`session-hud pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          hudVisible || phase === 'paused' ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Top: pattern name + timer */}
        <div className="absolute inset-x-4 top-5 flex items-center justify-center gap-3 text-center sm:gap-4">
          <span className="font-display text-lg text-text-bright">
            {patternTrans.name}
          </span>
          {showDevanagari && selectedPattern.nameDevanagari && (
            <span className="font-devanagari text-sm text-gold">
              {selectedPattern.nameDevanagari}
            </span>
          )}
          <span className="rounded-full border border-gold/25 bg-bg-canvas/65 px-3 py-1 text-sm font-semibold text-gold tabular-nums">
            {formatTimer(isStopwatch ? elapsed : remaining)}
          </span>
        </div>

        {isAtlantis && selectedPattern.visual === 'flame' && hudVisible && phase === 'active' && <FireSelector compact />}

        {/* Audio indicator — desktop only */}
        {soundEnabled && (
          <div className="absolute right-6 top-6 hidden items-center gap-2 text-sm text-text-muted lg:flex">
            {bellsOnly ? <Bell size={16} /> : selectedPattern.requiresHeadphones ? <Headphones size={16} /> : <AudioLines size={16} />}
            {bellsOnly ? t.sessionSettings.bellsOnly : t.audioMode[selectedPattern.audioConfig.mode]}
          </div>
        )}

        {/* Bottom controls */}
        <div className={`session-controls ${hudVisible || phase === 'paused' ? 'pointer-events-auto' : ''} absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-10 flex items-center justify-center gap-3 px-3 sm:gap-4`}>
          {/* Info button */}
          <Button
            variant="outline"
            size="icon"
            className="size-12 rounded-full border-border-ornament bg-bg-surface/80 text-text-muted hover:text-text-bright"
            onClick={() => { handlePause(); setInfoOpen(true) }}
            aria-label={t.common.showMore}
          >
            <Info className="size-5" />
          </Button>

          {/* Guide visibility toggle */}
          {guidedMode && (
            <Button
              variant="outline"
              size="icon"
              className={`h-11 w-11 rounded-full border-border-ornament bg-bg-surface/80 hover:text-text-bright ${
                guideVisible ? 'text-turmeric' : 'text-text-dim'
              }`}
              onClick={() => setGuideVisible((v) => !v)}
              aria-label={guideVisible ? t.session.hideGuide : t.session.showGuide}
              title={guideVisible ? t.session.hideGuide : t.session.showGuide}
            >
              <span className="font-heading text-xs font-semibold">Aa</span>
            </Button>
          )}

          {/* Pause / Resume */}
          {phase === 'paused' ? (
            <Button
              size="lg"
              className="h-12 min-w-0 shrink rounded-full px-3 whitespace-normal sm:px-8"
              onClick={handleResume}
            >
              <Play className="hidden sm:block" fill="currentColor" />{t.session.resume}
            </Button>
          ) : (
            <Button
              size="icon"
              className="size-13 rounded-full"
              onClick={handlePause}
              aria-label={t.session.pause}
            >
              <Pause fill="currentColor" className="size-5" />
            </Button>
          )}

          {/* Stop */}
          <Button
            variant="outline"
            size="icon"
            className="size-12 rounded-full border-border-ornament bg-bg-surface/80 text-text-muted hover:text-text-bright"
            onClick={handleStop}
            aria-label={t.session.stop}
          >
            <X className="size-5" />
          </Button>
        </div>

        {/* Paused overlay */}
        {phase === 'paused' && !infoOpen && (
          <div className="absolute inset-0 flex items-center justify-center bg-bg-canvas/75 backdrop-blur-sm">
            <p className="font-body text-sm font-bold tracking-[.22em] text-text-bright">{t.session.paused}</p>
          </div>
        )}
      </div>

      {/* Keyboard hints */}
      {phase === 'paused' && !infoOpen && (
        <div className="pointer-events-none absolute inset-x-6 bottom-24 hidden text-center text-xs text-text-muted [@media(hover:hover)]:block">
          {t.session.keyHints}
        </div>
      )}

      {/* Closing the info leaves the session paused until an explicit resume */}
      <PatternInfoDialog
        pattern={selectedPattern}
        open={infoOpen}
        onOpenChange={setInfoOpen}
      />
    </div>
  )
}
