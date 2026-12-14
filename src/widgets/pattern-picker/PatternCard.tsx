import { Headphones, Heart, Info } from 'lucide-react'
import type { PatternConfig, TrajectoryType } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { practiceDuration } from '@/shared/lib/format'
import { useTranslation } from '@/shared/lib/i18n'
import { EvidenceBadge } from '@/shared/ui/evidence-badge'

const symbols: Record<TrajectoryType, string> = {
  horizontal: '↔', vertical: '↕', circular: '○', diagonal: '⤢', figure8: '∞', fixation: '•',
}

interface PatternCardProps {
  pattern: PatternConfig
  favorite: boolean
  onSelect: () => void
  onFavorite: () => void
  onInfo: () => void
}

export function PatternCard({ pattern, favorite, onSelect, onFavorite, onInfo }: PatternCardProps) {
  const { t, tp, locale, showDevanagari } = useTranslation()
  const { name, description } = tp(pattern.id)
  const summary = description.split(/[.!?。।！？]/, 1)[0]
  const duration = useSessionStore(s => s.patternOverrides[pattern.id]?.sessionDuration ?? pattern.defaultSessionDuration)
  const selected = useSessionStore(s => s.selectedPattern.id === pattern.id)
  return (
    <article className="practice-card" data-pattern={pattern.id} data-category={pattern.category} data-selected={selected}>
      <button className="choose" aria-current={selected} onClick={onSelect}>
        <span className="practice-meta">
          <span className="category">{t.categories[pattern.category]}</span>
          <span className="audio-meta">
            <span className="motion-symbol" title={t.trajectory[pattern.trajectory]}>{symbols[pattern.trajectory]}</span>
            <span className="audio-mode">{t.audioMode[pattern.audioConfig.mode]}</span>
            {pattern.requiresHeadphones && <Headphones size={15} aria-label={t.sessionSettings.headphonesRecommended} />}
          </span>
        </span>
        <span className="practice-name">
          {name}
          {showDevanagari && pattern.nameDevanagari && (
            <span lang="sa" className="font-devanagari">{pattern.nameDevanagari}</span>
          )}
        </span>
        <span className="summary">{summary}</span>
        <span className="evidence"><EvidenceBadge level={pattern.evidenceLevel} /></span>
      </button>
      <div className="card-actions">
        <button className="more" aria-label={t.common.showMore + ' · ' + name} title={t.common.showMore} onClick={onInfo}>
          <Info size={17} /><span>{t.common.showMore}</span>
        </button>
        <span>{practiceDuration(duration, locale)}</span>
        <button className="heart" aria-label={t.home.favorites + ' · ' + name}
          aria-pressed={favorite} onClick={onFavorite}>
          <Heart size={17} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  )
}
