import { FacetHeart } from '@/shared/ui/FacetHeart'
import { isAtlantis } from '@/shared/config/edition'
import { useState } from 'react'
import { Heart } from 'lucide-react'
import { allPatterns, type PatternConfig } from '@/entities/pattern'
import { useTranslation } from '@/shared/lib/i18n'
import { PatternInfoDialog } from './PatternInfoDialog'
import { PatternCard } from './PatternCard'

const filters = ['all', 'drishti', 'emdr', 'sleep', 'favorites'] as const
const storageKey = 'saccada-favorites'

function savedFavorites(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}

export function PatternPicker({ onSelect }: { onSelect: (p: PatternConfig) => void }) {
  const [info, setInfo] = useState<PatternConfig | null>(null)
  const [filter, setFilter] = useState<typeof filters[number]>('all')
  const [favorites, setFavorites] = useState(savedFavorites)
  const { t } = useTranslation()
  const patterns = allPatterns.filter(p => filter === 'favorites'
    ? favorites.includes(p.id)
    : filter === 'all' || filter === p.category)

  function toggleFavorite(id: string) {
    const next = favorites.includes(id) ? favorites.filter(key => key !== id) : [...favorites, id]
    setFavorites(next)
    localStorage.setItem(storageKey, JSON.stringify(next))
  }

  return (
    <section>
      <div className="library-heading">
        <h2>{t.home.practices}</h2>
        <div className="filters" role="group" aria-label={t.home.library}>
          {filters.map(key => (
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {key === 'favorites'
                ? <>{isAtlantis ? <FacetHeart size={18} filled={filter === key} /> : <Heart size={16} />}<span>{t.home.favorites}</span></>
                : t.categories[key]}
            </button>
          ))}
        </div>
      </div>
      <div className="practice-grid">
        {patterns.map(p => (
          <PatternCard key={p.id} pattern={p} favorite={favorites.includes(p.id)}
            onInfo={() => setInfo(p)} onSelect={() => onSelect(p)} onFavorite={() => toggleFavorite(p.id)} />
        ))}
      </div>
      <PatternInfoDialog pattern={info} open={info !== null} onOpenChange={open => { if (!open) setInfo(null) }} />
      {patterns.length === 0 && (
        <p className="py-12 text-center text-text-muted" role="status">{t.home.noFavorites}</p>
      )}
    </section>
  )
}
