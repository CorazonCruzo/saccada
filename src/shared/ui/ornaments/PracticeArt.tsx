import { memo, type ReactNode } from 'react'

function repeat(count: number, draw: (i: number) => ReactNode) {
  return Array.from({ length: count }, (_, i) => <g key={i}>{draw(i)}</g>)
}

function Sunburst({ inner, outer, count }: { inner: number; outer: number; count: number }) {
  return repeat(count, i => (
    <path d={`M0 -${inner}V-${outer - (i % 2 ? 4 : 0)}`} transform={`rotate(${360 * i / count})`} />
  ))
}

function Light({ x = 0, y = 0, r = 4 }: { x?: number; y?: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="jewel">
      <circle r={r * 1.9} opacity=".7" strokeWidth=".6" />
      <circle r={r} fill="currentColor" />
      <circle r={r * .62} fill="#fff9e5" stroke="none" />
    </g>
  )
}

function Lamp({ flame }: { flame?: ReactNode }) {
  if (flame) return <>
    <g opacity=".65" strokeWidth=".7">
      <Sunburst inner={38} outer={46} count={60} />
      <circle r="34" />
      {repeat(6, i => <path transform={`rotate(${60 * i})`}
        d="M-20 -34.64H20L40 0M-4 -38L0 -43L4 -38L0 -33Z" />)}
      <circle r="30" strokeDasharray=".4 3.8" />
    </g>
    {flame}
  </>
  return <>
    <g transform="translate(0 -9)">
      <circle r="26" opacity=".6" strokeWidth=".7" />
      <g opacity=".74" strokeWidth=".75"><Sunburst inner={30} outer={39} count={48} /></g>
      <circle r="41" strokeDasharray=".1 4.2" />
      <path className="jewel wick" fill="currentColor" stroke="none"
        d="M-1 15 C-18 8 2 -5 -1 -23 C3 -14 21 9 2 15 C7 8 0 5 1 -4 C-8 9 -3 10 -1 15Z" />
      <path d="M0 14Q-4 11 1 5Q5 13 0 14" fill="#fff3bb" />
    </g>
    <path fill="currentColor" fillOpacity=".14" d="M-38 6Q0 13 38 6Q27 25 0 25T-38 6Z" />
    <path d="M-33 12Q0 19 33 12 M-25 18Q0 25 25 18 M-4 25Q0 32 -16 35H16Q0 32 4 25 M-20 38H20" />
    <path d="M-26 16Q0 22 26 16" strokeDasharray=".45 3.7" strokeWidth="1.6" />
    <path d="M-44 35H-24M24 35H44M-30 41H30" opacity=".6" strokeWidth=".7" />
  </>
}

function Waves({ diagonal = false }: { diagonal?: boolean }) {
  return <g transform={diagonal ? 'rotate(-28) scale(.84)' : undefined}>
    {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1)`}>
      <circle cx="38" r="40" opacity=".63" strokeDasharray=".8 3" />
      <circle cx="38" r="33" opacity=".45" />
      <circle cx="55" r="5" />
      <circle cx="55" r="9" opacity=".66" />
      {repeat(6, i => <ellipse cx="32" rx="32" ry={10 + i * 3.8} transform={`rotate(${-30 + i * 10} 32 0)`}
        strokeWidth={i === 5 ? 1.1 : .6} opacity={i === 5 ? .86 : .46} />)}
    </g>)}
    <path d="M-83 0H83" strokeWidth=".6" />
    <g className="shuttle"><Light r={4.1} /></g>
  </g>
}

function Gaze({ closed = false, side = false }: { closed?: boolean; side?: boolean }) {
  return <>
    <g opacity=".5" strokeWidth=".8">
      <circle r="39" strokeDasharray="1 4" />
      <circle r="33" />
      <Sunburst inner={38} outer={45} count={32} />
    </g>
    <path d="M-87 0H-48M48 0H87" strokeDasharray="1 4" />
    {closed ? <>
      <path d="M-42 -5Q0 32 42 -5 M-36 -6Q0 23 36 -6" strokeWidth="1.7" />
      {repeat(11, i => <path d={`M${(i - 5) * 7} ${13 - (i - 5) ** 2 * .52}l${(i - 5) * 1.65} 8`} />)}
      <Light y={-12} r={3.5} />
    </> : <>
      <path d="M-46 0Q0 -44 46 0Q0 44 -46 0Z" fill="currentColor" fillOpacity=".08" strokeWidth="1.6" />
      <path d="M-46 -5 Q0 -50 46 -5M-39 9Q0 43 39 9" opacity=".75" />
      <g className={side ? 'iris side' : 'iris'} transform={side ? 'translate(16) scale(.8)' : undefined}>
        <circle r="19" />
        <g opacity=".78" strokeWidth=".75"><Sunburst inner={11} outer={18} count={36} /></g>
        <circle r="9" />
        <Light r={4} />
      </g>
    </>}
  </>
}

function Lotus() {
  return <>
    <circle cy="-5" r="39" strokeWidth=".75" opacity=".5" />
    <circle cy="-5" r="43" strokeDasharray=".2 3.65" />
    {[-1, 1].map(sign => <g key={sign} transform={`scale(${sign} 1)`}>
      <path d="M0 22Q17 -9 55 0Q42 28 0 22 M0 22Q17 -21 34 -24 Q43 16 0 22"
        fill="currentColor" fillOpacity=".06" />
      <path d="M5 22Q18 8 46 4Q32 20 5 22 M6 20Q20 7 30 -17Q35 5 6 20M0 22Q17 17 41 32Q10 39 0 22Z" />
      <path d="M18 -2Q20 -21 10 -28 L9 -16 M40 1L45 -11L36 -8" />
      <path d="M31 27H70 M46 31H85 M17 38H56 M10 42H28" opacity=".65" strokeWidth=".75"/>
    </g>)}
    <path className="jewel" d="M0 23Q-30 4 0 -30Q30 4 0 23Z" fill="currentColor" fillOpacity=".17" />
    <path d="M0 18Q-17 4 0 -19Q17 4 0 18Z" />
    <g className="rising"><Light y={2} r={3.5} /></g>
  </>
}

function Rosette() {
  return <>
    <circle r="39" opacity=".56" /><circle r="45" strokeDasharray=".5 4.2" />
    {repeat(12, i => <g transform={`rotate(${i * 30})`}>
      <path d="M0 0Q-18 -21 0 -38Q18 -21 0 0" fill="currentColor" fillOpacity=".06" />
      <circle cy="-42" r="1.2" fill="currentColor" />
    </g>)}
    <g className="orbit"><Light x={28} y={-28} /></g>
    <Light />
  </>
}

function Sun() {
  return <>
    <circle r="43" strokeDasharray=".4 5" />
    <g strokeWidth=".95"><Sunburst inner={20} outer={39} count={56} /></g>
    <circle r="17" /><circle r="13" fill="currentColor" fillOpacity=".2" />
    <Light r={7} />
  </>
}

function Column() {
  return <>
    {[-1, 1].map(sign => <g key={sign} transform={`scale(1 ${sign})`}>
      {repeat(9, i => <path d={`M-80 ${10 + i * 3} Q-28 ${-23 + i * 4} 0 34 Q28 ${-23 + i * 4} 80 ${10 + i * 3}`}
        opacity={i === 0 ? 1 : .46} strokeWidth={i === 0 ? 1.3 : .8} />)}
      <circle cy="34" r="7" strokeDasharray="1 2" />
      <Light y={34} r={3} />
    </g>)}
    <g className="rising"><Light /></g>
  </>
}

function Peaks() {
  return <>
    <circle cy="-7" r="32" strokeWidth=".7" opacity=".54" />
    <circle cy="-7" r="37" strokeDasharray=".4 3.8" />
    <path d="M-95 30L-43 1L-17 14L0 -11L20 14L50 -4L94 30 M-75 32L-53 16L-38 26L-24 11M33 24L53 10L80 32" />
    <path d="M0 -11L-6 12L-12 15L-24 34L11 34L4 15L12 12Z M50 -4L39 23L71 25 M-43 1L-49 17L-29 13" fill="currentColor" fillOpacity=".24" />
    <path d="M-59 37H59M-43 42H46" opacity=".6" />
    <g className="rising"><Light y={-23} r={3.5} /></g>
  </>
}

function FigureEight() {
  return <>
    {repeat(9, i => {
      const y = i * 2 + 18
      return <path key={i} d={`M0 0C60 ${-1.5*y} 84 ${y} 49 ${y}S-46 ${-y} -54 ${-y}C-95 ${-y} -62 ${1.45*y} 0 0`}
        opacity={i === 4 ? 1 : .36} strokeWidth={i === 4 ? 1.5 : .7} />
    })}
    <g className="loop"><Light /></g>
  </>
}

const motifs: Record<string, ReactNode> = {
  emdr_classic: <Waves />, pralokita: <Gaze />, avalokita: <Lotus />,
  sama: <Sun />, nimilita: <Gaze closed />, alokita: <Rosette />, sachi: <Gaze side />,
  ullokita: <Peaks />, anuvritta: <Column />,
  emdr_diagonal: <Waves diagonal />, sleep_rem: <FigureEight />,
}

export const PracticeArt = memo(function PracticeArt({ id, flame }: { id: string; flame?: ReactNode }) {
  return (
    <svg className="practice-art" viewBox="-140 -58 280 116" fill="none" aria-hidden="true"
      stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <g strokeWidth=".7" opacity=".58">
        <circle r="51" opacity=".55" />
        <circle r="48.5" strokeDasharray=".7 3.1" />
        <path d="M0 -58v13M0 45V58M-140 0h85m110 0h85" />
        <path d="M-106 0h22M84 0h22" strokeWidth="4" strokeDasharray=".5 4" />
        <path d="M-85 0l4 -2.5 4 2.5 -4 2.5ZM85 0l-4 -2.5 -4 2.5 4 2.5Z" fill="currentColor" />
      </g>
      {id === 'trataka' ? <Lamp flame={flame} /> : motifs[id]}
    </svg>
  )
})
