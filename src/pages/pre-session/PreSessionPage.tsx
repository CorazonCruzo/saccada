import { FireSelector } from '@/features/animation'
import { isAtlantis, isAndroidBuild } from '@/shared/config/edition'
import { isHapticsSupported } from '@/platform'
import { useLayoutEffect, useRef, useState } from 'react'
import { Bell, ChevronDown, Play, SlidersHorizontal, Square, Volume2, VolumeX, Info, Vibrate, Eye, ScanEye } from 'lucide-react'
import { PatternInfoDialog } from '@/widgets/pattern-picker'
import { SessionPlayer } from '@/widgets/session-player'
import { SensitivityNotice } from '@/shared/ui/sensitivity-notice'
import { useStartSession } from './useStartSession'
import { useSoundPreview } from './useSoundPreview'
import { useSessionStore } from '@/entities/session'
import { type AudioConfig, type BackgroundRotation, type BackgroundPatternId, allBackgroundPatterns, canRotateBackground } from '@/entities/pattern'
import { CameraHelp, testCamera, type CameraIssue } from '@/features/eye-tracking'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import { Slider } from '@/shared/ui/slider'
import { HeadphonesIcon } from '@/shared/ui/headphones-icon'
import { EvidenceBadge } from '@/shared/ui/evidence-badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
} from '@/shared/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { practiceDuration } from '@/shared/lib/format'

type Step = 'settings' | 'start' | 'preview'

function tuning(config: AudioConfig, locale: string, bellsOnly: boolean) {
  const { frequency, droneIntervals, binauralDelta, subBass } = config
  const notes = bellsOnly
    ? [frequency * 2, frequency * 3]
    : droneIntervals?.map(ratio => frequency * ratio) ?? [frequency]
  if (!bellsOnly && binauralDelta) notes.push(frequency + binauralDelta)
  if (!bellsOnly && subBass) notes.push(subBass)
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  return notes.sort((a, b) => a - b).map(fmt.format).join(' · ') + (locale === 'ru' ? ' Гц' : ' Hz')
}

interface PreSessionDialogProps {
  initialStep: Step
  onOpenChange: (open: boolean) => void
}

export function PreSessionDialog({ onOpenChange, initialStep }: PreSessionDialogProps) {
  const startSession = useStartSession()
  const sheet = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const {
    selectedPattern,
    sessionDuration, setSessionDuration,
    speed, setSpeed,
    volume, setVolume,
    soundEnabled, toggleSound,
    bellsOnly, setBellsOnly,
    hapticEnabled, toggleHaptic,
    guidedMode, toggleGuided,
    eyeTrackingEnabled, setEyeTracking,
    calibratedAt, setCalibratedAt,
    visualScale, setVisualScale,
    backgroundPattern, setBackgroundPattern,
    backgroundRotation, setBackgroundRotation,
  } = useSessionStore()

  const { t, tp, locale, showDevanagari } = useTranslation()
  const patternT = tp(selectedPattern.id)
  const [accepted, setAccepted] = useState(() => useSessionStore.getState().sensitivityDismissed)
  const [step, setStep] = useState<Step>(accepted ? 'settings' : initialStep)
  const showSettings = step === 'settings'
  const [infoOpen, setInfoOpen] = useState(false)
  const [preview, setPreview] = useState(accepted && initialStep === 'preview')
  const sample = useSoundPreview(preview)
  const hasBells = selectedPattern.phases.some(phase => phase.type === 'eyes-closed')
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [cameraStatus, setCameraStatus] = useState<CameraIssue | null>(null)
  const request = useRef(0)
  useLayoutEffect(() => () => { request.current++ }, [])
  const [cameraLoading, setCameraLoading] = useState(false)

  // Keep the same portal and focus trap when switching between steps.
  useLayoutEffect(() => {
    if (sheet.current) sheet.current.scrollTop = 0
    title.current?.focus({ preventScroll: true })
  }, [step])

  useLayoutEffect(() => {
    if (!cameraStatus) return
    const retry = sheet.current?.querySelector('.camera-help > button')
    retry?.scrollIntoView?.({ block: 'nearest' })
  }, [cameraStatus])

  async function handleToggleEyeTracking() {
    const id = ++request.current
    setCameraStatus(null)
    if (eyeTrackingEnabled || cameraLoading) {
      setCameraLoading(false)
      setEyeTracking(false)
      return
    }
    sample.stop()
    setCameraLoading(true)
    const issue = await testCamera()
    // The dialog may have been closed or the request cancelled while waiting.
    if (request.current !== id || useSessionStore.getState().selectedPattern.id !== selectedPattern.id) return
    setCameraLoading(false)
    setCameraStatus(issue)
    setEyeTracking(!issue)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent ref={sheet} className="session-sheet" onOpenAutoFocus={event => {
        event.preventDefault()
        title.current?.focus({ preventScroll: true })
      }}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle ref={title} tabIndex={-1} className="font-display text-3xl leading-tight font-medium tracking-tight outline-none">
            {patternT.name}
            {showDevanagari && selectedPattern.nameDevanagari && (
              <span className="ml-3 font-devanagari text-lg tracking-normal text-gold" lang="sa">{selectedPattern.nameDevanagari}</span>
            )}
          </DialogTitle>
          <DialogDescription>{patternT.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {!showSettings && <SensitivityNotice />}
          {showSettings && <>
            {preview && <div className="h-44 overflow-hidden rounded-xl border border-border-ornament">
                <SessionPlayer pattern={selectedPattern} isPlaying={!infoOpen} speed={speed}
                  soundEnabled={sample.listening} audioEngine={sample.listening ? sample.engine : null}
                  visualScale={visualScale} backgroundPattern={backgroundPattern}
                  backgroundRotation={backgroundRotation} />
              </div>}
            {isAtlantis && <FireSelector />}
            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{t.preSession.howTo}</h2>
                <EvidenceBadge level={selectedPattern.evidenceLevel} size="md" />
              </div>
              <p className="text-sm leading-relaxed text-text-muted">{patternT.instruction}</p>
              <div className="flex flex-wrap gap-x-6">
                <button className="flex items-center gap-2 text-sm text-teal" onClick={() => { sample.stop(); setInfoOpen(true) }}>
                  <Info size={16} />{t.common.showMore}
                </button>
                <button className="flex items-center gap-2 text-sm text-teal" aria-expanded={preview}
                  onClick={() => {
                    sample.stop()
                    if (!accepted) setStep('preview')
                    else {
                      setPreview(!preview)
                      if (!preview) sheet.current?.scrollTo(0, 0)
                    }
                  }}>
                  <Eye size={16} />{t.home.preview}
                </button>
              </div>
              <PatternInfoDialog pattern={selectedPattern} open={infoOpen} onOpenChange={setInfoOpen} />
            </section>

            {!isAndroidBuild && (
            <section className="camera-setup">
              <button type="button" className="camera-toggle" role="switch" aria-checked={eyeTrackingEnabled}
                onClick={handleToggleEyeTracking}>
                <ScanEye size={21} />
                <span>{cameraLoading ? t.common.cancel : t.sessionSettings.eyeTracking}</span>
                <i aria-hidden="true" />
              </button>
              <p>{selectedPattern.trajectory === 'fixation' ? t.gaze.still : t.gaze.motion}</p>
              <p>{t.gaze.privacy}</p>
              {cameraLoading && <p role="status">{t.gaze.waiting}</p>}
              {eyeTrackingEnabled && (
                <div role="status" className="mt-1 flex flex-wrap items-center gap-2 text-teal">
                  {!calibratedAt ? t.sessionSettings.calibrationNeeded : <>
                    {t.sessionSettings.calibrated}
                    <button type="button" className="underline" onClick={() => setCalibratedAt(null)}>
                      {t.sessionSettings.recalibrate}
                    </button>
                  </>}
                </div>
              )}
              {cameraStatus && <CameraHelp issue={cameraStatus} retry={handleToggleEyeTracking} />}
            </section>
            )}

            {/* Duration */}
            <div>
              <div className="flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg bg-bg-surface p-1">
                <Button
                  variant={sessionDuration > 0 ? 'default' : 'ghost'}
                  size="sm" className="rounded-md"
                  aria-pressed={sessionDuration > 0} onClick={() => { if (sessionDuration === 0) setSessionDuration(selectedPattern.defaultSessionDuration) }}
                >
                  {t.sessionSettings.timerMode}
                </Button>
                <Button
                  variant={sessionDuration === 0 ? 'default' : 'ghost'}
                  size="sm" className="rounded-md"
                  aria-pressed={sessionDuration === 0} onClick={() => setSessionDuration(0)}
                >
                  {t.sessionSettings.stopwatchMode}
                </Button>
              </div>
              {sessionDuration > 0 ? (
                <div className="mt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-xs tracking-widest text-text-dim uppercase">
                      {t.sessionSettings.duration}
                    </span>
                    <span className="font-heading text-sm text-turmeric">
                      {practiceDuration(sessionDuration, locale)}
                    </span>
                  </div>
                  <Slider
                    value={[sessionDuration]}
                    onValueChange={([v]) => setSessionDuration(v)}
                    min={30_000}
                    max={1_800_000}
                    step={30_000}
                    className="mt-2"
                    aria-label={t.sessionSettings.duration}
                  />
                </div>
              ) : (
                <p className="mt-3 font-body text-xs text-text-muted">
                  {t.sessionSettings.unlimited}
                </p>
              )}
            </div>

            {/* Sound + Volume + Headphones */}
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  aria-pressed={soundEnabled} onClick={() => { sample.stop(); toggleSound() }}
                  className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 transition-all ${
                    soundEnabled ? 'bg-saffron/15 text-saffron' : 'text-text-dim hover:text-text-muted'
                  }`}
                >
                  {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                  <span className="font-heading text-sm font-semibold tracking-wide">{t.sessionSettings.sound}</span>
                </button>
                {soundEnabled && (
                  <div className="flex min-w-28 flex-1 items-center gap-2">
                    <Slider
                      value={[volume]}
                      onValueChange={([v]) => {
                        setVolume(v)
                        if (sample.listening) sample.engine.setVolume((v / 100) ** 2)
                      }}
                      max={100}
                      step={1}
                      className="min-w-16 flex-1" aria-label={t.sessionSettings.volume}
                    />
                    <span className="w-9 text-right text-xs text-gold tabular-nums">{volume}%</span>
                  </div>
                )}
              </div>
              {soundEnabled && <>
                <p className="mt-1.5 text-[13px] leading-relaxed text-text-muted">
                  {bellsOnly ? t.sessionSettings.bellGuide : patternT.soundProfile}
                  <span className="mt-1 block text-xs text-text-muted tabular-nums">{tuning(selectedPattern.audioConfig, locale, bellsOnly)}</span>
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
                  <button type="button" className="sound-sample flex items-center gap-2 text-sm font-semibold text-teal disabled:opacity-40"
                    aria-pressed={sample.listening} onClick={sample.listen} disabled={!sample.listening && !volume}>
                    {sample.listening ? <Square size={13} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                    {sample.listening ? t.sessionSettings.stopSample : t.sessionSettings.listen}
                  </button>
                  {hasBells && (
                    <button type="button" className="bells-only flex items-center gap-2 rounded-full border border-border-ornament px-3 text-[13px] text-text-muted aria-pressed:border-gold/50 aria-pressed:bg-gold/10 aria-pressed:text-gold"
                      aria-pressed={bellsOnly} onClick={() => { sample.stop(); setBellsOnly(!bellsOnly) }}>
                      <Bell size={15} fill={bellsOnly ? 'currentColor' : 'none'} />{t.sessionSettings.bellsOnly}
                    </button>
                  )}
                </div>
                {!bellsOnly && selectedPattern.requiresHeadphones && (
                  <div className="flex items-center gap-1.5">
                    <HeadphonesIcon className="h-4 w-4 text-indigo" />
                    <span className="font-body text-xs text-indigo">{t.sessionSettings.headphonesRecommended}</span>
                  </div>
                )}
              </>}
            </div>

            {/* Advanced settings */}
            <div>
              <button
                aria-expanded={advancedOpen} onClick={() => setAdvancedOpen(!advancedOpen)}
                className="flex cursor-pointer items-center gap-2 font-heading text-sm tracking-wider text-text-bright transition-colors hover:text-turmeric"
              >
                <SlidersHorizontal size={17} />
                <span>{t.preSession.advancedSettings}</span>
                <ChevronDown size={16} className={advancedOpen ? 'rotate-180' : undefined} />
              </button>

              {advancedOpen && (
                <div className="mt-3 space-y-4 rounded-lg border border-border-ornament bg-bg-surface/30 p-4">
                  {/* Speed */}
                  <div>
                    <span className="font-heading text-xs tracking-widest text-text-dim uppercase">{t.sessionSettings.speed}</span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {[0.5, 1, 1.5, 2].map((s) => (
                        <Button key={s} variant={speed === s ? 'default' : 'ghost'} size="sm" onClick={() => setSpeed(s)}>
                          {s}x
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Visual Scale */}
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-xs tracking-widest text-text-dim uppercase">{t.sessionSettings.visualScale}</span>
                      <span className="font-heading text-sm text-turmeric">{visualScale.toFixed(1)}x</span>
                    </div>
                    <Slider aria-label={t.sessionSettings.visualScale} value={[visualScale]} onValueChange={([v]) => setVisualScale(v)} min={0.3} max={3} step={0.1} className="mt-2" />
                  </div>

                  {/* Background */}
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-xs tracking-widest text-text-dim uppercase">{t.sessionSettings.background}</span>
                      {(backgroundPattern !== selectedPattern.defaultBackground || backgroundRotation !== selectedPattern.defaultBackgroundRotation) && (
                        <button
                          onClick={() => { setBackgroundPattern(selectedPattern.defaultBackground); setBackgroundRotation(selectedPattern.defaultBackgroundRotation) }}
                          className="cursor-pointer font-body text-[10px] text-text-dim underline transition-colors hover:text-text-muted"
                        >
                          {t.sessionSettings.resetBackground}
                        </button>
                      )}
                    </div>
                    <div className="mt-2">
                      <Select value={backgroundPattern} onValueChange={(v) => setBackgroundPattern(v as BackgroundPatternId)}>
                        <SelectTrigger size="sm" className="w-44 border-border-ornament bg-bg-surface/50 font-heading text-xs text-text-bright">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="border-border-ornament bg-bg-mid">
                          {allBackgroundPatterns.map((bgId) => (
                            <SelectItem key={bgId} value={bgId} className="font-heading text-xs text-text-bright">
                              {t.backgroundName[bgId] ?? bgId}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {canRotateBackground(backgroundPattern, selectedPattern.trajectory) && (
                      <div className="mt-3">
                        <span className="font-heading text-xs tracking-widest text-text-dim uppercase">{t.sessionSettings.backgroundRotation}</span>
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {(['none', 'ccw', 'cw'] as BackgroundRotation[]).map((rot) => (
                            <button
                              key={rot}
                              onClick={() => setBackgroundRotation(rot)}
                              className={`cursor-pointer rounded-md px-2 py-1 font-heading text-[10px] tracking-wider transition-all ${
                                backgroundRotation === rot ? 'bg-gold/15 text-gold' : 'text-text-dim hover:text-text-muted'
                              }`}
                            >
                              {rot === 'none' ? '\u2715' : rot === 'ccw' ? t.sessionSettings.rotationCCW : t.sessionSettings.rotationCW}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {isHapticsSupported() && (
                    <ToggleRow label={t.sessionSettings.haptic} icon={<Vibrate size={18} />} active={hapticEnabled} onToggle={toggleHaptic} />
                  )}

                  {/* Guided text */}
                  <ToggleRow label={t.sessionSettings.guided} icon={'\u2630'} active={guidedMode} onToggle={toggleGuided} />
                </div>
              )}
            </div>

          </>}
        </div>
        <div className="sheet-footer">
          {!showSettings && (
            <Button variant="outline" className="size-12 rounded-full" aria-label={t.sessionSettings.title}
              onClick={() => { setAccepted(true); setStep('settings') }}><SlidersHorizontal /></Button>
          )}
          <Button className="h-12 flex-1 rounded-full" onClick={() => {
            request.current++
            setCameraLoading(false)
            sample.stop()
            if (step === 'preview') {
              setAccepted(true)
              setPreview(true)
              setStep('settings')
            } else if (showSettings && !accepted) {
              setStep('start')
            } else {
              void startSession()
            }
          }}>
            {step === 'preview'
              ? <><Eye />{t.home.preview}</>
              : <><Play fill="currentColor" />{t.preSession.start} · {practiceDuration(sessionDuration, locale)}</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ToggleRow({ label, icon, active, onToggle }: { label: string; icon: React.ReactNode; active: boolean; onToggle: () => void }) {
  return (
    <button
      aria-pressed={active}
      onClick={onToggle}
      className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition-all ${
        active ? 'bg-turmeric/15 text-turmeric' : 'text-text-dim hover:text-text-muted'
      }`}
    >
      <span className="text-base">{icon}</span>
      <span className="font-heading text-sm font-semibold tracking-wide">{label}</span>
      <span className={`ml-auto inline-block h-2 w-2 rounded-full ${active ? 'bg-turmeric' : 'bg-text-dim'}`} />
    </button>
  )
}
