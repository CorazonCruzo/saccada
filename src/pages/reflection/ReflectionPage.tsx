import { FacetHeart } from '@/shared/ui/FacetHeart'
import { isAtlantis } from '@/shared/config/edition'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSessionStore } from '@/entities/session'
import { patternsById } from '@/entities/pattern'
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
  const { t } = useTranslation()
  const { lastSession, setLastSession, setSessionState, selectedPattern } = useSessionStore()

  const [rating, setRating] = useState<number | null>(null)
  const [hoveredRating, setHoveredRating] = useState<number | null>(null)
  const [note, setNote] = useState('')

  const pattern = patternsById[lastSession?.patternId ?? ''] ?? selectedPattern
  const sessionType = pattern.sessionType as 'calming' | 'activating' | 'focusing' | 'processing'
  const question = t.reflection.question[sessionType] ?? t.reflection.title

  function navigateToResults() {
    setSessionState('results')
    navigate('/results', { replace: true })
  }

  function handleSave() {
    if (lastSession) {
      setLastSession({
        ...lastSession,
        reflectionRating: rating ?? undefined,
        note: note.trim() || lastSession.note,
      })
    }
    navigateToResults()
  }

  function handleSkip() {
    navigateToResults()
  }

  const displayRating = hoveredRating ?? rating

  return (
    <main className="grid h-dvh grid-rows-[minmax(0,1fr)_auto_1fr] justify-items-center overflow-y-auto bg-bg-deep p-6">
      <div className="row-start-2 flex w-full max-w-sm flex-col items-center">
        {/* Question */}
        <h1 className="text-center font-display text-2xl text-balance text-text-bright sm:text-3xl">
          {question}
        </h1>

        {/* Heart rating */}
        <div className="mt-8 flex items-center gap-1 sm:gap-3">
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

        {/* Rating label */}
        <p className="mt-2 h-6 font-body text-sm text-text-muted">
          {rating != null ? t.reflection.ratingLabels[rating - 1] : ''}
        </p>

        {/* Note */}
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label={t.reflection.notePlaceholder}
          placeholder={t.reflection.notePlaceholder}
          rows={2}
          className="mt-4 w-full resize-none rounded-2xl border border-border-ornament bg-bg-surface/50 p-4 font-body text-base text-text-bright placeholder:text-text-dim focus:border-gold focus:outline-none"
        />

        {/* Actions */}
        <div className="mt-6 flex items-center gap-4">
          <button
            onClick={handleSkip}
            className="min-h-12 cursor-pointer text-sm text-text-muted transition-colors hover:text-text-bright"
          >
            {t.reflection.skip}
          </button>
          <Button className="h-12 rounded-full px-6 font-body font-bold tracking-normal" onClick={handleSave} disabled={rating == null}>
            {t.reflection.save}
          </Button>
        </div>
      </div>
      <div className="row-start-3 min-h-28 self-start">
        <ContextualHint id="hint_post_session" show position="inline" timeoutMs={3200} />
      </div>
    </main>
  )
}
