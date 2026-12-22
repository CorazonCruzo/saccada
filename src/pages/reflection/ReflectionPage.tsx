import { FacetHeart } from '@/shared/ui/FacetHeart'
import { isAtlantis } from '@/shared/config/edition'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isWorsening } from '@/core'
import { useSessionStore, type LastSession } from '@/entities/session'
import { patternsById } from '@/entities/pattern'
import { ChangeScale, GroundingStep, getSafetyCopy } from '@/features/safety'
import { saveSession } from '@/features/session-history'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import { ContextualHint } from '@/shared/ui/contextual-hint'

const HEART_COUNT = 5

function HeartIcon({ filled, className }: { filled: boolean; className?: string }) {
  if (isAtlantis) return <FacetHeart filled={filled} className={className} />
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.5}
      className={className}
    >
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  )
}

export default function ReflectionPage() {
  const navigate = useNavigate()
  const { t, locale } = useTranslation()
  const { copy, lang } = getSafetyCopy(locale)
  const { lastSession, setLastSession, setSessionState, selectedPattern } = useSessionStore()

  const [change, setChange] = useState<number | null>(null)
  const [rating, setRating] = useState<number | null>(null)
  const [hoveredRating, setHoveredRating] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [grounding, setGrounding] = useState(false)

  const pattern = patternsById[lastSession?.patternId ?? ''] ?? selectedPattern
  const sessionType = pattern.sessionType as 'calming' | 'activating' | 'focusing' | 'processing'
  const question = t.reflection.question[sessionType] ?? t.reflection.title
  const worse = isWorsening(null, null, change)

  function update(answers: Partial<LastSession>) {
    if (!lastSession) return
    const updated = { ...lastSession, ...answers }
    setLastSession(updated)
    void saveSession(updated)
  }

  // Saved at once: whoever feels worse may close the app right here.
  function handleChange(value: number) {
    setChange(value)
    update({ change: value })
  }

  function save() {
    update({ reflectionRating: worse ? undefined : rating ?? undefined, note: note.trim() || lastSession?.note })
  }

  function openResults() {
    setSessionState('results')
    navigate('/results', { replace: true })
  }

  function handleGrounding() {
    save()
    setGrounding(true)
    window.scrollTo(0, 0)
  }

  const displayRating = hoveredRating ?? rating

  if (grounding) {
    return (
      <div className="library-layout" lang={lang}>
        <main className="library-page flex min-h-dvh flex-col justify-center">
          <GroundingStep copy={copy} onCalmer={openResults} />
        </main>
      </div>
    )
  }

  return (
    <div className="library-layout">
      <main className="library-page mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center">
        <div lang={lang}>
          <h1 className="mb-6 text-center font-display text-2xl text-balance text-text-bright sm:text-3xl">{copy.changeQuestion}</h1>
          <ChangeScale copy={copy} value={change} onSelect={handleChange} />
          {worse && <p role="alert" className="mt-6 border-l border-lotus pl-4 text-[15px] leading-relaxed text-text-bright">{copy.worse}</p>}
        </div>

        {!worse && (
          <section className="mt-9 flex flex-col items-center">
            <h2 className="text-center font-display text-xl text-balance text-text-bright">{question}</h2>
            <div className="mt-4 flex items-center gap-1 sm:gap-3">
              {Array.from({ length: HEART_COUNT }, (_, i) => {
                const value = i + 1
                const isFilled = displayRating != null && value <= displayRating
                return (
                  <button
                    key={value}
                    onClick={() => setRating(value)}
                    onMouseEnter={() => setHoveredRating(value)}
                    onMouseLeave={() => setHoveredRating(null)}
                    aria-pressed={rating === value}
                    className={`grid size-12 cursor-pointer place-items-center transition-all duration-200 ${
                      isFilled ? 'text-saffron scale-110' : 'text-saffron/40 hover:text-saffron/60'
                    }`}
                    aria-label={`${value}/5 — ${t.reflection.ratingLabels[i]}`}
                  >
                    <HeartIcon filled={isFilled} className="h-10 w-10" />
                  </button>
                )
              })}
            </div>
            <p className="mt-2 h-6 font-body text-sm text-text-muted">
              {rating != null ? t.reflection.ratingLabels[rating - 1] : ''}
            </p>
          </section>
        )}

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label={t.reflection.notePlaceholder}
          placeholder={t.reflection.notePlaceholder}
          rows={2}
          className="mt-5 w-full resize-none rounded-2xl border border-border-ornament bg-bg-surface/50 p-4 font-body text-base text-text-bright placeholder:text-text-dim focus:border-gold focus:outline-none"
        />

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <button
            onClick={openResults}
            className="min-h-12 cursor-pointer text-sm text-text-muted transition-colors hover:text-text-bright"
          >
            {t.reflection.skip}
          </button>
          {worse
            ? <Button lang={lang} className="h-12 rounded-full px-6 font-body font-bold tracking-normal" onClick={handleGrounding}>{copy.grounding.start}</Button>
            : (
              <Button className="h-12 rounded-full px-6 font-body font-bold tracking-normal" onClick={() => { save(); openResults() }} disabled={rating == null && change == null}>
                {t.reflection.save}
              </Button>
            )}
        </div>
        <div className="mt-6 min-h-20 text-center">
          {!worse && <ContextualHint id="hint_post_session" show position="inline" timeoutMs={3200} />}
        </div>
      </main>
    </div>
  )
}
