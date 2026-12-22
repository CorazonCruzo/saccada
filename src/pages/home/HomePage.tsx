import { FireSelector } from '@/features/animation'
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { AudioLines, ChevronRight, MoveHorizontal, ScanEye, Camera, Bell, Clock3, Headphones, Play, SlidersHorizontal, VolumeX } from 'lucide-react'
import { allPatterns } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { formatLocalIso, listPendingLaterChecks } from '@/features/lab'
import { useConsent } from '@/features/safety'
import { PatternPicker } from '@/widgets/pattern-picker'
import { getEmdrCopy } from '@/pages/emdr/copy'
import { useStartSession } from '@/pages/pre-session/useStartSession'
import { PreSessionDialog } from '@/pages/pre-session/PreSessionPage'
import { useTranslation } from '@/shared/lib/i18n'
import { useDocumentMeta } from '@/shared/lib/seo'
import { practiceDuration } from '@/shared/lib/format'
import { isAtlantis, isAndroidBuild } from '@/shared/config/edition'
import { PracticeDial } from './PracticeDial'

export default function HomePage() {
  const { selectedPattern, fireStyle, selectPattern, sessionDuration, eyeTrackingEnabled, soundEnabled, bellsOnly } = useSessionStore()
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<'start' | 'settings' | 'preview' | null>(() => params.has('camera') ? 'settings' : null)
  const [entering, setEntering] = useState(false)
  const [hallWebglReady, setHallWebglReady] = useState(false)
  const enterTimerRef = useRef<number | null>(null)
  const { t, tp, locale, showDevanagari } = useTranslation()
  const startSession = useStartSession()

  useEffect(() => () => {
    if (enterTimerRef.current !== null) window.clearTimeout(enterTimerRef.current)
  }, [])

  function beginPractice() {
    if (!accepted) {
      setDialog('start')
      return
    }
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!isAtlantis || reduced || import.meta.env.MODE === 'test') {
      void startSession()
      return
    }
    if (entering) return
    setEntering(true)
    enterTimerRef.current = window.setTimeout(() => {
      enterTimerRef.current = null
      void startSession()
    }, 420)
  }
  useDocumentMeta('home')
  const { accepted } = useConsent()
  const { copy: emdr, lang: emdrLang } = getEmdrCopy(locale)
  // A tap on the reminder opens this page, so the question has to be visible here.
  const checkWaiting = useLiveQuery(async () => (await listPendingLaterChecks(formatLocalIso(new Date())).catch(() => [])).length > 0, [])
  const pattern = tp(selectedPattern.id)
  const sanskrit = showDevanagari && selectedPattern.nameDevanagari && (
    <span lang="sa" className="font-devanagari">{selectedPattern.nameDevanagari}</span>
  )
  const SoundIcon = !soundEnabled ? VolumeX : bellsOnly ? Bell : selectedPattern.requiresHeadphones ? Headphones : AudioLines
  const soundLabel = bellsOnly ? t.sessionSettings.bellsOnly : t.audioMode[selectedPattern.audioConfig.mode]
  const index = allPatterns.findIndex(p => p.id === selectedPattern.id)

  return (
    <main>
      <section className="quick-practice" data-motion={selectedPattern.trajectory}
        data-fire={isAtlantis && selectedPattern.visual === 'flame' ? fireStyle : undefined}
        data-visual={selectedPattern.visual} data-pattern={isAtlantis ? selectedPattern.id : undefined}
        data-entering={entering || undefined} data-webgl-hall={hallWebglReady || undefined} aria-label={t.home.quickStart}>
        <div className="quick-copy" aria-live="polite" aria-atomic="true">
          <p className="eyebrow">
            <span>{String(index + 1).padStart(2, '0')} <span>/ {allPatterns.length}</span></span>
            {t.categories[selectedPattern.category]}
            {isAtlantis && sanskrit}
          </p>
          <h1 className="quick-name" data-length={pattern.name.length > 11 ? 'long' : pattern.name.length > 7 ? 'medium' : 'short'}>
            {pattern.name}
            {!isAtlantis && sanskrit}
          </h1>
          {isAtlantis && selectedPattern.visual === 'flame' ? <FireSelector /> :
            <p className="quick-description">{pattern.description.split(/[.!?。।！？]/, 1)[0]}</p>}
          <div className="quick-meta">
            <span><Clock3 />{practiceDuration(sessionDuration, locale)}</span>
            {eyeTrackingEnabled && <span><Camera />{t.sessionSettings.eyeTracking}</span>}
            <span><SoundIcon />{soundEnabled ? soundLabel : t.sessionSettings.sound}</span>
            {isAtlantis && selectedPattern.visual === 'bindu' && <FireSelector />}
          </div>
        </div>
        <div className="quick-controls">
          <button className="start" onClick={beginPractice}>
            {isAtlantis ? (
              <svg width="20" height="22" viewBox="0 0 20 22" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="M2 2L18 11 2 20Z" strokeWidth="1.5" />
                <path d="M6 8L11 11 6 14Z" fill="currentColor" />
              </svg>
            ) : <Play size={16} fill="currentColor" />}
            {t.sessionSettings.beginSession}
          </button>
          <button className="tune" aria-label={t.sessionSettings.title} title={t.sessionSettings.title}
            onClick={() => setDialog('settings')}>
            {isAtlantis ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="M1 7H6L9 4 12 7 9 10 6 7M12 7H23M1 17H12L15 14 18 17 15 20 12 17M18 17H23" />
              </svg>
            ) : <SlidersHorizontal size={20} />}
          </button>
          <Link to="/emdr" className="emdr-entry" lang={emdrLang}>
            <MoveHorizontal size={19} />
            <span><strong>{emdr.homeTitle}</strong> · {emdr.homeDetail}{checkWaiting && <em>{emdr.checkWaiting}</em>}</span>
            <ChevronRight size={15} />
          </Link>
        </div>
        {isAtlantis && !isAndroidBuild && (
          <Link to="/onboarding?gaze" className="gaze-invite">
            <ScanEye size={19} />
            {t.gaze.link}
            <span>{selectedPattern.trajectory === 'fixation' ? t.gaze.demo : t.gaze.title}</span>
            <ChevronRight size={15} />
          </Link>
        )}
        <PracticeDial index={index} paused={dialog !== null} entering={entering}
          onPreview={() => setDialog('preview')} onHallWebglReady={setHallWebglReady} />
      </section>
      <PatternPicker onSelect={p => { selectPattern(p); setDialog('settings') }} />
      {dialog && <PreSessionDialog initialStep={dialog}
        onOpenChange={open => {
          if (open) return
          setDialog(null)
          if (params.has('camera')) {
            params.delete('camera')
            setParams(params, { replace: true })
          }
        }} />}
    </main>
  )
}
