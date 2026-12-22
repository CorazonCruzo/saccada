import { memo } from 'react'
import { isAtlantis } from '@/shared/config/edition'
import { Armillary } from './Armillary'
import dial from './dial.webp'

/** The dot in each A echoes the point of fixation. */
export function Wordmark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 211 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 5.1C13.3.7 2 1 2 7c0 7 15.5 2.6 15.5 10C17.5 23.5 5 24 .7 18.4
        M31 22.5 41 2l10 20.5M81 6a10 10 0 1 0 0 12M114 6a10 10 0 1 0 0 12
        M126 22.5 136 2l10 20.5M161 2h6a10 10 0 0 1 0 20h-6Z M189 22.5 199 2l10 20.5" />
      {[41, 136, 199].map(x => <circle key={x} cx={x} cy="17.5" r="1.6" fill="var(--metal)" stroke="none" />)}
    </svg>
  )
}

/** A stone relief beneath a separate glass scale. The stimulus is always drawn above both. */
export const Mandala = memo(function Mandala({ divisions = 12, interactive }: {
  divisions?: number
  interactive?: boolean
}) {
  if (isAtlantis) return <Armillary interactive={interactive} />
  return (
    <span aria-hidden="true" className="mandala">
      {interactive && (
        <svg viewBox="-500 -250 1000 500" className="meridians" fill="none" stroke="currentColor" strokeWidth=".9">
          <circle r="251" opacity=".45" />
          <circle r="265" opacity=".6" strokeWidth="4" strokeDasharray=".7 4.5" />
          <circle r="294" opacity=".3" />
          <circle r="327" opacity=".7" strokeWidth="1.5" strokeDasharray="1.5 7" />
          <circle r="376" opacity=".32" />
          {[-1, 1].map(sign => <g key={sign} transform={`scale(${sign} 1)`}>
            <path d="M216 0H450 M250 -196L380 196 M250 196L380 -196" opacity=".26" />
            <path d="M267 -123A294 294 0 0 1 268 121" strokeWidth="3.5" strokeDasharray=".75 3.5" />
            <path d="M221 -103L409 -191 M221 103L409 191" opacity=".56" />
            <circle cx="267" cy="-124" r="4" />
            <circle cx="267" cy="124" r="4" />
            <path d="M224 -76A237 237 0 0 1 224 76" className="dial-horizon" strokeWidth="1.7" />
          </g>)}
        </svg>
      )}
      <img className="relief" src={dial} alt="" draggable={false} />
      <svg viewBox="-250 -250 500 500" className="dial-scale" fill="none" stroke="currentColor" strokeWidth=".8">
        <circle r="94" opacity=".6" />
        <circle r="90" opacity=".55" strokeDasharray=".8 4.81" />
        <circle r="150" strokeWidth=".65" opacity=".52" />
        <circle r="193" strokeWidth="2.5" strokeDasharray=".7 4.35" opacity=".52" />
        <circle r="217" opacity=".42" />
        <circle r="222" opacity=".68" strokeWidth="5" strokeDasharray=".75 4.09" />
        <circle r="231" opacity=".4" />
        <g opacity=".85" className="dial-arc">
          <circle r="228" strokeWidth="1.25" strokeDasharray="72 12 4 5 4 380.52" />
          <circle r="237" strokeWidth=".7" strokeDasharray="9 32 280 175.37" />
        </g>
        {Array.from({ length: divisions }, (_, i) =>
          <g key={i} transform={`rotate(${360 * i / divisions})`}>
            <path d="M0 -202v15M0 -216v-11M0 -242v-9" />
            {!interactive && <path d="M0 -230l3.5 -5 -3.5 -5 -3.5 5Z" fill="currentColor" />}
          </g>)}
      </svg>
    </span>
  )
})
