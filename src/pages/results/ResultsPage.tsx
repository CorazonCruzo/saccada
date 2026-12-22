import { useRef, useCallback, useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { isWorsening } from '@/core'
import { useSessionStore } from '@/entities/session'
import { patternsById } from '@/entities/pattern'
import { HeatmapViewer } from '@/widgets/heatmap-viewer'
import { GroundingList, formatChange, getSafetyCopy } from '@/features/safety'
import { getSessionFocusScore, saveSession } from '@/features/session-history'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import { LampFlame } from '@/widgets/pattern-picker'
import { isAtlantis } from '@/shared/config/edition'
import { PracticeArt } from '@/shared/ui/ornaments'
import { formatTimer } from '@/shared/lib/format'
import type { SessionRecord } from '@/shared/lib/db'

export default function ResultsPage() {
  const navigate = useNavigate()
  const { lastSession, setLastSession, setSessionState, soundEnabled, bellsOnly } = useSessionStore()
  const { t, tp, locale, showDevanagari } = useTranslation()
  const { copy, lang } = getSafetyCopy(locale)
  const heatmapContainerRef = useRef<HTMLDivElement>(null)
  const [gazeMapOpen, setGazeMapOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const savedRef = useRef(false)

  // The record exists since the start of the practice. This only fills in what could not be written then.
  useEffect(() => {
    if (!lastSession || savedRef.current) return
    savedRef.current = true
    void saveSession(lastSession)
  }, [lastSession])

  const handleExportPng = useCallback(() => {
    const canvas = heatmapContainerRef.current?.querySelector('canvas')
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `saccada-heatmap-${Date.now()}.png`
      a.click()
      URL.revokeObjectURL(url)
    })
  }, [])

  const focusScore = useMemo(() => lastSession
    ? getSessionFocusScore(lastSession as SessionRecord, patternsById[lastSession.patternId])
    : null, [lastSession])

  if (!lastSession) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-bg-deep px-6 py-10">
        <p className="font-body text-base text-text-muted">{t.results.noData}</p>
        <Button className="mt-4" onClick={() => navigate('/')}>
          {t.common.goHome}
        </Button>
      </div>
    )
  }

  const pattern = patternsById[lastSession.patternId]
  const hasGaze = lastSession.gazePoints && lastSession.gazePoints.length > 0
  const worse = isWorsening(null, null, lastSession.change)
  function handleNewSession() {
    setSessionState('idle')
    navigate('/')
  }

  function handleRepeat() {
    setSessionState('countdown')
    navigate('/session')
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-bg-deep px-6 py-8">
      <div className="w-full max-w-sm">
        {/* Header */}
        <div className="text-center">
          <div className="result-art" data-pattern={lastSession.patternId}>
            <PracticeArt id={lastSession.patternId} flame={isAtlantis && pattern?.visual === 'flame' ? <LampFlame /> : undefined} />
          </div>
          <p className="mt-3 text-xs font-bold tracking-widest text-text-muted uppercase">
            {t.results.title}
          </p>
          {showDevanagari && pattern?.nameDevanagari && (
            <p className="mt-2 font-devanagari text-xl text-gold">{pattern.nameDevanagari}</p>
          )}
          <h1 className="mt-2 font-display text-3xl text-balance text-text-bright sm:text-4xl">
            {tp(lastSession.patternId)?.name ?? lastSession.patternName}
          </h1>
        </div>

        {/* Stats */}
        <div className="mt-8 space-y-4">
          <StatRow label={t.results.duration} value={formatTimer(lastSession.elapsed)} />
          <StatRow
            label={t.results.status}
            value={lastSession.completed ? t.results.completed : t.results.endedEarly}
            valueColor={lastSession.completed ? 'text-teal' : 'text-turmeric'}
          />
          {pattern && (
            <>
              <StatRow label={t.results.pattern} value={t.trajectory[pattern.trajectory]} />
              {soundEnabled && <StatRow label={t.results.audio} value={bellsOnly ? t.sessionSettings.bellsOnly : t.audioMode[pattern.audioConfig.mode]} />}
            </>
          )}
          {hasGaze && (
            <StatRow label={t.results.gazePoints} value={String(lastSession.gazePoints!.length)} />
          )}
          {focusScore != null && (
            <div className="flex items-center justify-between border-b border-border-ornament/50 pb-2">
              <span className="font-heading text-xs tracking-widest text-text-dim uppercase">
                {t.history.focus}
              </span>
              <span className="font-heading text-lg font-semibold tabular-nums text-teal">
                {focusScore}%
              </span>
            </div>
          )}
          {lastSession.change !== undefined && (
            <div className="border-b border-border-ornament/50 pb-2 text-sm" lang={lang}>
              <p className="text-text-muted">{copy.changeQuestion}</p>
              <p className="mt-1 font-semibold text-text-bright">{copy.change[lastSession.change]} ({formatChange(lastSession.change)})</p>
            </div>
          )}
          {lastSession.reflectionRating != null && (
            <div className="flex items-center justify-between border-b border-border-ornament/50 pb-2">
              <span className="font-heading text-xs tracking-widest text-text-dim uppercase">
                {t.reflection.title}
              </span>
              <span className="flex items-center gap-0.5 text-saffron">
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className={i < lastSession.reflectionRating! ? 'opacity-100' : 'opacity-20'}>
                    {'\u2665'}
                  </span>
                ))}
              </span>
            </div>
          )}
        </div>

        {/* Heatmap (desktop only — eye tracking requires webcam) */}
        <div className="hidden sm:block">
        {hasGaze ? (
          <div className="mt-6">
            {gazeMapOpen ? (
              <>
                <button
                  onClick={() => setGazeMapOpen(false)}
                  className="mb-2 flex w-full cursor-pointer items-center justify-between"
                >
                  <span className="font-heading text-xs tracking-widest text-text-dim uppercase">
                    {t.results.heatmapTitle}
                  </span>
                  <span className="font-body text-xs text-text-muted hover:text-text-bright">
                    {t.results.hideGazeMap}
                  </span>
                </button>
                <div
                  ref={heatmapContainerRef}
                  className="overflow-hidden rounded-xl border border-border-ornament bg-bg-mid"
                  style={{ aspectRatio: '16 / 9' }}
                >
                  <HeatmapViewer
                    gazePoints={lastSession.gazePoints!}
                    sourceWidth={lastSession.viewportWidth}
                    sourceHeight={lastSession.viewportHeight}
                    className="h-full w-full"
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 w-full text-xs"
                  onClick={handleExportPng}
                >
                  {t.results.exportPng}
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setGazeMapOpen(true)}
              >
                {t.results.showGazeMap}
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-1.5 text-text-dim">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
            <span className="font-body text-xs">{t.results.heatmapPlaceholder}</span>
          </div>
        )}
        </div>

        {/* Note */}
        <div className="mt-6">
          {noteOpen || lastSession.note ? (
            <textarea
              value={noteText || lastSession.note || ''}
              onChange={(e) => setNoteText(e.target.value)}
              onBlur={() => {
                const text = noteText.trim()
                if (text && lastSession) {
                  const updated = { ...lastSession, note: text }
                  setLastSession(updated)
                  void saveSession(updated)
                }
              }}
              placeholder={t.results.notePlaceholder}
              aria-label={t.results.notePlaceholder}
              className="w-full resize-none rounded-lg border border-border-ornament bg-bg-mid px-3 py-2 font-body text-sm font-light text-text-bright placeholder:text-text-dim focus:border-teal focus:outline-none"
              rows={3}
              autoFocus={!lastSession.note}
            />
          ) : (
            <button
              onClick={() => setNoteOpen(true)}
              className="w-full cursor-pointer rounded-lg border border-dashed border-input px-3 py-2 text-center font-body text-xs text-text-muted transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {t.results.addNote}
            </button>
          )}
        </div>

        {worse && (
          <div className="mt-8" lang={lang}>
            <p className="border-l border-lotus pl-4 text-[15px] leading-relaxed text-text-bright">{copy.worse}</p>
            <details className="mt-4 border-y border-border-ornament py-1">
              <summary className="flex min-h-11 cursor-pointer items-center text-[15px] text-gold">{copy.grounding.start}</summary>
              <div className="pb-4"><GroundingList copy={copy} /></div>
            </details>
          </div>
        )}

        {/* Actions */}
        <div className="mt-8 flex flex-col gap-3">
          {!worse && (
            <Button size="lg" className="min-h-12 h-auto w-full rounded-full font-body font-bold tracking-normal whitespace-normal" onClick={handleRepeat}>
              {t.results.repeatSession}
            </Button>
          )}
          <Button variant="outline" className="min-h-12 h-auto w-full rounded-full font-body tracking-normal whitespace-normal" onClick={handleNewSession}>
            {worse ? t.common.goHome : t.results.newSession}
          </Button>
        </div>
      </div>
    </main>
  )
}

function StatRow({
  label,
  value,
  valueColor = 'text-text-bright',
}: {
  label: string
  value: string
  valueColor?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border-ornament/50 pb-2 text-sm">
      <span className="text-text-muted">{label}</span>
      <span className={`text-right font-semibold ${valueColor}`}>{value}</span>
    </div>
  )
}
