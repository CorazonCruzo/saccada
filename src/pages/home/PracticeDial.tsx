import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react'
import { allPatterns, type PatternConfig } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { playBrassDetent } from '@/features/audio/brassDetent'
import { useTranslation } from '@/shared/lib/i18n'
import { Mandala } from '@/shared/ui/ornaments'
import { isAtlantis } from '@/shared/config/edition'
import { shouldEnableWebglHall } from '@/shared/lib/deviceTier'
import { useDialSwipe } from './useDialSwipe'
import { useHallParallax } from './useHallParallax'
import { HallAtmosphere } from './HallAtmosphere'
import { HallWebgl } from './HallWebgl'
import { GazePath } from './GazePath'

function StepArrow({ next }: { next?: boolean }) {
  if (!isAtlantis) return next ? <ChevronRight /> : <ChevronLeft />
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" aria-hidden="true">
      <g transform={next ? 'rotate(180 24 24)' : undefined}>
        <path d="M2 24 24 2 46 24 24 46Z" fill="var(--facet)" stroke="none" />
        <path d="M20 6 2 24 20 42M28 6 46 24 28 42" strokeWidth="1.1" />
        <path d="M27 15 18 24 27 33" strokeWidth="1.85" />
        <path d="M21.5 4 24 1.5 26.5 4 24 6.5ZM21.5 44 24 41.5 26.5 44 24 46.5Z" stroke="none" fill="currentColor" />
      </g>
    </svg>
  )
}

interface Props {
  index: number
  paused: boolean
  entering?: boolean
  onPreview: () => void
  onHallWebglReady?: (ready: boolean) => void
}

// Sample just the first visible seconds. If the compositor is struggling,
// give the moving target priority over glints, water and decorative rotation.
function useQuietDial(paused: boolean) {
  const [quiet, setQuiet] = useState(false)
  useEffect(() => {
    if (!isAtlantis || paused || quiet) return
    let last = 0, total = 0, frames = 0
    function sample(now: number) {
      const delta = now - last
      if (last && delta < 150 && !document.hidden) {
        total += delta
        frames++
      }
      last = now
      if (total < 2400) id = requestAnimationFrame(sample)
      else if (frames * 1000 < 22 * total) setQuiet(true)
    }
    let id = requestAnimationFrame(sample)
    return () => cancelAnimationFrame(id)
  }, [paused, quiet])
  return quiet
}

export function PracticeDial({ index, paused, entering = false, onPreview, onHallWebglReady }: Props) {
  const { t, tp } = useTranslation()
  const { selectedPattern, selectPattern, backgroundPattern, soundEnabled, volume, fireStyle } = useSessionStore()
  const dialRef = useRef<HTMLDivElement>(null)
  const quiet = useQuietDial(paused)
  const [webglReady, setWebglReady] = useState(false)
  const [degraded, setDegraded] = useState(false)
  const allowRichHall = isAtlantis && shouldEnableWebglHall() && !degraded
  useHallParallax(dialRef, isAtlantis && shouldEnableWebglHall() && !paused && !quiet)
  const count = allPatterns.length
  const prev = allPatterns[(index + count - 1) % count]
  const next = allPatterns[(index + 1) % count]
  const choose = (p: PatternConfig) => {
    if (isAtlantis) playBrassDetent(soundEnabled, volume)
    selectPattern(p)
  }
  const swipe = useDialSwipe(direction => choose(direction === 1 ? next : prev))
  const hasDial = backgroundPattern !== 'zen'
  const handleWebglReady = (ready: boolean) => {
    setWebglReady(ready)
    onHallWebglReady?.(ready)
  }

  return (
    <div ref={dialRef} className="instrument" data-paused={paused} data-quiet={quiet || undefined} {...(isAtlantis && swipe)}>
      {allowRichHall && !paused && !quiet && (
        <HallWebgl
          tone={selectedPattern.binduColor}
          fireStyle={selectedPattern.visual === 'flame' ? fireStyle : undefined}
          trajectory={selectedPattern.trajectory}
          patternId={selectedPattern.id}
          entering={entering}
          active
          onReady={handleWebglReady}
          onDegrade={() => {
            setDegraded(true)
            handleWebglReady(false)
          }}
        />
      )}
      {allowRichHall && (!webglReady || paused || quiet) && (
        <HallAtmosphere
          tone={selectedPattern.binduColor}
          fireStyle={selectedPattern.visual === 'flame' ? fireStyle : undefined}
          active={!paused && !quiet}
        />
      )}
      {isAtlantis && (
        <span className="water-light" key={selectedPattern.id} aria-hidden="true">
          <i /><i /><i />
        </span>
      )}
      <button className="step" aria-label={t.onboarding.prev + ' · ' + tp(prev.id).name}
        onClick={() => choose(prev)}><StepArrow />{isAtlantis && <span>{tp(prev.id).name}</span>}</button>
      <button className="hero-preview" aria-label={t.home.preview + ' · ' + t.trajectory[selectedPattern.trajectory]}
        onClick={onPreview}>
        {hasDial && <Mandala divisions={count} interactive />}
        <GazePath key={selectedPattern.id} paused={paused} />
        <span className="expand"><Expand size={15} /><span>{t.home.preview}</span></span>
      </button>
      <button className="step" aria-label={t.onboarding.next + ' · ' + tp(next.id).name}
        onClick={() => choose(next)}>{isAtlantis && <span>{tp(next.id).name}</span>}<StepArrow next /></button>
      {hasDial && (
        <div className="dial-stops" role="radiogroup" aria-label={t.home.practices}>
          {allPatterns.map((p, i) => {
            const angle = i * 2 * Math.PI / count
            const label = tp(p.id).name
            return (
              <input key={p.id} type="radio" name="practice" value={p.id} checked={i === index}
                title={label} aria-label={label} onChange={() => choose(p)}
                style={{ left: `${50 + 47 * Math.sin(angle)}%`, top: `${50 - 47 * Math.cos(angle)}%` }} />
            )
          })}
        </div>
      )}
    </div>
  )
}
