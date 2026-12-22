import { fireStyles, useSessionStore } from '@/entities/session'
import { useTranslation } from '@/shared/lib/i18n'

const glyph = {
  sun: <><circle cx="12" cy="12" r="5.8"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/>
    <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.5 4.5l2 2m11 11 2 2M4.5 19.5l2-2m11-11 2-2"/></>,
  helios: <><circle cx="12" cy="12" r="6.3"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>
    <path d="M2 13C2 6 8 2 14 2M22 11c0 7-6 11-12 11"/></>,
  bonfire: <path d="M12 22C4 22 1 15 6 8q0 4 2 4C11 9 9 5 13 2c0 6 5 7 3 12q3-2 3-5c4 8-1 13-7 13Zm0 0q-6-3 0-9 6 6 0 9Z"/>,
  spire: <path d="M7 22C25 14 4 8 17 2M17 22C-1 14 20 8 7 2M6 17c0-6 12-6 12-11M18 17C18 11 6 11 6 6"/>,
  candle: <path d="M12 12C5 9 13 5 12 1c2 3 6 9 0 11ZM12 12v3M9 21v-6h6v6m-9 0h12"/>,
}

export function FireSelector({ compact = false }: { compact?: boolean }) {
  const { t, tp } = useTranslation()
  const text = t.sessionSettings.fire
  const { selectedPattern, fireStyle, setFireStyle, fieryBindu, toggleFieryBindu } = useSessionStore()
  if (selectedPattern.visual !== 'flame') {
    return (
      <button type="button" className="corona-toggle" aria-pressed={fieryBindu} onClick={toggleFieryBindu}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{glyph.sun}</svg>
        {text.bindu}
      </button>
    )
  }
  const next = fireStyles[(fireStyles.indexOf(fireStyle) + 1) % fireStyles.length]
  if (compact) {
    return (
      <button type="button" className="fire-cycle" onClick={() => setFireStyle(next)}
        title={text[next]} aria-label={text[fireStyle] + ' → ' + text[next]}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{glyph[fireStyle]}</svg>
        <span>{text[fireStyle]}</span>
        <svg viewBox="0 0 12 24" aria-hidden="true"><path d="m3 7 5 5-5 5"/></svg>
      </button>
    )
  }
  return (
    <div className="fire-selector" role="group" aria-label={tp('trataka').name}>
      {fireStyles.map(style => (
        <button type="button" key={style} data-fire={style} aria-pressed={fireStyle === style}
          onClick={() => setFireStyle(style)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{glyph[style]}</svg>
          {text[style]}
        </button>
      ))}
    </div>
  )
}
