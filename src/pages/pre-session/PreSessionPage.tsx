import { useRef, useState } from 'react'
import { ChevronDown, Play, SlidersHorizontal, Volume2, VolumeX, Info, Vibrate, Eye } from 'lucide-react'
import { PatternInfoDialog } from '@/widgets/pattern-picker'
import { SessionPlayer } from '@/widgets/session-player'
import { SensitivityNotice } from '@/shared/ui/sensitivity-notice'
import { useStartSession } from './useStartSession'
import { useSessionStore } from '@/entities/session'
import { type BackgroundRotation, type BackgroundPatternId, allBackgroundPatterns, rotatableBackgrounds } from '@/entities/pattern'
import { checkCameraPermission, requestCameraAccess } from '@/features/eye-tracking'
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

interface PreSessionDialogProps {
  initialStep: Step
  onOpenChange: (open: boolean) => void
}

export function PreSessionDialog({ onOpenChange, initialStep }: PreSessionDialogProps) {
  const startSession = useStartSession()
  const sheet = useRef<HTMLDivElement>(null)
  const {
    selectedPattern,
    sessionDuration, setSessionDuration,
    speed, setSpeed,
    volume, setVolume,
    soundEnabled, toggleSound,
    hapticEnabled, toggleHaptic,
    guidedMode, toggleGuided,
    eyeTrackingEnabled, setEyeTracking,
    calibratedAt, setCalibratedAt,
    visualScale, setVisualScale,
    backgroundPattern, setBackgroundPattern,
    backgroundRotation, setBackgroundRotation,
  } = useSessionStore()

  const { t, tp, locale } = useTranslation()
  const patternT = tp(selectedPattern.id)
  const [accepted, setAccepted] = useState(() => useSessionStore.getState().sensitivityDismissed)
  const [step, setStep] = useState<Step>(accepted ? 'settings' : initialStep)
  const showSettings = step === 'settings'
  const [infoOpen, setInfoOpen] = useState(false)
  const [preview, setPreview] = useState(accepted && initialStep === 'preview')
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [cameraStatus, setCameraStatus] = useState<string | null>(null)
  const [cameraLoading, setCameraLoading] = useState(false)

  async function handleToggleEyeTracking() {
    if (cameraLoading) return
    if (eyeTrackingEnabled) {
      setEyeTracking(false)
      setCameraStatus(null)
      return
    }
    setCameraStatus(null)
    setCameraLoading(true)
    try {
      const permission = await checkCameraPermission()
      if (permission === 'unavailable') { setCameraStatus(t.sessionSettings.cameraNotAvailable); return }
      if (permission === 'denied') { setCameraStatus(t.sessionSettings.cameraDenied); return }
      if (permission === 'granted') { setEyeTracking(true); return }
      const granted = await requestCameraAccess()
      if (granted) setEyeTracking(true)
      else setCameraStatus(t.sessionSettings.cameraDenied)
    } finally {
      setCameraLoading(false)
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent ref={sheet} key={step} className="session-sheet">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-heading text-3xl font-bold">
            {patternT.name}
          </DialogTitle>
          <DialogDescription>{patternT.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {!showSettings && <SensitivityNotice />}
          {showSettings && <>
            {preview && <div className="h-44 overflow-hidden rounded-xl">
                <SessionPlayer pattern={selectedPattern} isPlaying={!infoOpen} speed={speed}
                  visualScale={visualScale} backgroundPattern={backgroundPattern}
                  backgroundRotation={backgroundRotation} />
              </div>}
            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{t.preSession.howTo}</h2>
                <EvidenceBadge level={selectedPattern.evidenceLevel} size="md" />
              </div>
              <p className="text-sm leading-relaxed text-text-muted">{patternT.instruction}</p>
              <div className="flex flex-wrap gap-x-6">
                <button className="flex items-center gap-2 text-sm text-teal" onClick={() => setInfoOpen(true)}>
                  <Info size={16} />{t.common.showMore}
                </button>
                <button className="flex items-center gap-2 text-sm text-teal" aria-expanded={preview}
                  onClick={() => {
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

            {/* Duration */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={sessionDuration > 0 ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => { if (sessionDuration === 0) setSessionDuration(selectedPattern.defaultSessionDuration) }}
                >
                  {t.sessionSettings.timerMode}
                </Button>
                <Button
                  variant={sessionDuration === 0 ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setSessionDuration(0)}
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
              <div className="flex flex-wrap items-center gap-3">
                <button
                  aria-pressed={soundEnabled} onClick={toggleSound}
                  className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 transition-all ${
                    soundEnabled ? 'bg-saffron/15 text-saffron' : 'text-text-dim hover:text-text-muted'
                  }`}
                >
                  {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                  <span className="font-heading text-sm font-semibold tracking-wide">{t.sessionSettings.sound}</span>
                </button>
                {soundEnabled && (
                  <div className="flex items-center gap-2">
                    <Slider
                      value={[volume]}
                      onValueChange={([v]) => setVolume(v)}
                      max={100}
                      step={1}
                      className="w-32" aria-label={t.sessionSettings.volume}
                    />
                    <span className="font-heading text-xs text-turmeric">{volume}%</span>
                  </div>
                )}
                {soundEnabled && selectedPattern.requiresHeadphones && (
                  <div className="flex items-center gap-1.5">
                    <HeadphonesIcon className="h-4 w-4 text-indigo" />
                    <span className="font-body text-xs text-indigo">{t.sessionSettings.headphonesRecommended}</span>
                  </div>
                )}
              </div>
              {soundEnabled && <p className="mt-2 text-xs leading-relaxed text-text-muted">{patternT.soundProfile}</p>}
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
                    {backgroundPattern !== 'zen' && rotatableBackgrounds.has(backgroundPattern) && (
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

                  {'vibrate' in navigator && (
                    <ToggleRow label={t.sessionSettings.haptic} icon={<Vibrate size={18} />} active={hapticEnabled} onToggle={toggleHaptic} />
                  )}

                  {/* Guided text */}
                  <ToggleRow label={t.sessionSettings.guided} icon={'\u2630'} active={guidedMode} onToggle={toggleGuided} />

                  {/* Eye Tracking — desktop only */}
                  <div className="hidden [@media(hover:hover)]:block">
                    <ToggleRow label={t.sessionSettings.eyeTracking} icon={'\u25CE'} active={eyeTrackingEnabled} onToggle={handleToggleEyeTracking} />
                    {eyeTrackingEnabled && !calibratedAt && (
                      <p className="mt-1.5 pl-2 font-body text-xs text-indigo">{t.sessionSettings.calibrationNeeded}</p>
                    )}
                    {eyeTrackingEnabled && calibratedAt && (
                      <div className="mt-1.5 flex items-center gap-2 pl-2">
                        <p className="font-body text-xs text-teal">{t.sessionSettings.calibrated}</p>
                        <button onClick={() => setCalibratedAt(null)} className="cursor-pointer font-body text-xs text-text-dim underline transition-colors hover:text-text-muted">
                          {t.sessionSettings.recalibrate}
                        </button>
                      </div>
                    )}
                    {cameraStatus && <p className="mt-1.5 pl-2 font-body text-xs text-lotus">{cameraStatus}</p>}
                  </div>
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
          <Button className="h-12 flex-1 rounded-full" disabled={cameraLoading} onClick={() => {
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
