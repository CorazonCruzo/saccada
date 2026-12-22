import { FacetHeart } from '@/shared/ui/FacetHeart'
import { Clock3, Headphones, Heart, Info } from 'lucide-react'
import { allPatterns, type PatternConfig } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { practiceDuration } from '@/shared/lib/format'
import { useTranslation } from '@/shared/lib/i18n'
import { PracticeArt } from '@/shared/ui/ornaments'
import { isAtlantis } from '@/shared/config/edition'
import { LampFlame } from './LampFlame'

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
  const position = allPatterns.findIndex(p => p.id === pattern.id) + 1
  return (
    <article className="practice-card" data-pattern={pattern.id} data-category={pattern.category} data-selected={selected}>
      <button className="choose" aria-current={selected} onClick={onSelect}>
        <span className="plate-number" aria-hidden="true">{String(position).padStart(2, '0')}</span>
        <PracticeArt id={pattern.id} flame={isAtlantis && pattern.visual === 'flame' ? <LampFlame /> : undefined} />
        <span className="practice-name">
          {name}
          {showDevanagari && pattern.nameDevanagari && (
            <span lang="sa" className="font-devanagari">{pattern.nameDevanagari}</span>
          )}
        </span>
        <span className="summary">{summary}</span>
        <span className="practice-meta">
          <Clock3 />{practiceDuration(duration, locale)}
          <span className="audio-meta" title={t.audioMode[pattern.audioConfig.mode]}>
            {pattern.requiresHeadphones && <Headphones aria-label={t.sessionSettings.headphonesRecommended} />}
            <span className="sr-only">{t.audioMode[pattern.audioConfig.mode]}</span>
          </span>
        </span>
      </button>
      <button className="heart" aria-label={t.home.favorites + ' · ' + name}
        aria-pressed={favorite} onClick={onFavorite}>
        {isAtlantis ? <FacetHeart filled={favorite} /> : <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />}
      </button>
      <button className="more" aria-label={t.common.showMore + ' · ' + name} title={t.patternInfo.evidenceLevel + ' · ' + t.evidenceLevel[pattern.evidenceLevel]} onClick={onInfo}>
        <span className="study-level" data-level={pattern.evidenceLevel}>{t.evidenceLevel[pattern.evidenceLevel]}</span>
        <Info size={17} />
      </button>
    </article>
  )
}
