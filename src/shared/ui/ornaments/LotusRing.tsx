import { memo, useId } from 'react'

/** One engraved petal per layer, repeated around the live fixation point. */
export const LotusRing = memo(function LotusRing() {
  const id = useId()
  const petals = (layer: string, count: number, offset = 0) =>
    Array.from({ length: count }, (_, i) => (
      <use key={i} href={`#${id}-${layer}`} transform={`rotate(${i * 360 / count + offset})`} />
    ))

  return (
    <svg className="lotus-ring" viewBox="-240 -240 480 480" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth=".72" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <g id={`${id}-outer`}>
          <path d="M-19 -148 Q-25 -166 -14 -181 Q-2 -195 0 -216 Q2 -195 14 -181 Q25 -166 19 -148" />
          <path d="M-16 -148 Q-22 -165 -12 -178 Q-3 -189 0 -202 Q3 -189 12 -178 Q22 -165 16 -148" />
          <path d="M0 -189 C-5 -171 -26 -167 0 -151 C26 -167 5 -171 0 -189Z" fill="currentColor" fillOpacity=".09" />
          <path d="M0 -155 Q-12 -161 0 -176 Q12 -161 0 -155Z" />
          <path d="M0 -168 Q-5 -162 0 -159 Q5 -162 0 -168Z" fill="currentColor" />
          <circle cy="-223" r="2.2" fill="currentColor" />
          <path d="M0 -230V-236M-24 -175Q-23 -185 -14 -191M24 -175Q23 -185 14 -191" />
          <path d="M-20 -165 Q0 -201 20 -165" strokeDasharray=".3 3" />
        </g>
        <g id={`${id}-middle`}>
          <path d="M-26 -97 Q-26 -115 -12 -122 Q-1 -127 0 -142 Q1 -127 12 -122 Q26 -115 26 -97" />
          <path d="M-23 -97 Q-23 -111 -8 -120 L0 -130 L8 -120 Q23 -111 23 -97" />
          <path d="M-16 -101 Q-9 -110 0 -112 Q9 -110 16 -101 Q0 -108 -16 -101" fill="currentColor" />
          <circle r="2" cy="-118" fill="currentColor" />
          <path d="M0 -130 L0 -141" />
          <circle cy="-144" r="1.6" />
        </g>
        <g id={`${id}-ray`}>
          <path d="M0 -70V-75 M0 -135V-143" />
          <circle r="1.2" cy="-98" fill="currentColor" stroke="none" />
        </g>
        <g id={`${id}-leaf`}>
          <path d="M-18 -70 Q-13 -84 0 -94 Q13 -84 18 -70 Q0 -76 -18 -70Z" fill="currentColor" fillOpacity=".055" />
          <path d="M-11 -72 Q-9 -82 0 -87 Q9 -82 11 -72" />
          <path d="M0 -76l-2 -4 2 -4 2 4Z" fill="currentColor" />
        </g>
        <g id={`${id}-bud`}>
          <path d="M-8 -124Q0 -143 8 -124Q0 -108 -8 -124Z" />
          <circle cy="-124" r="2" fill="currentColor" />
        </g>
      </defs>
      <g opacity=".36">
        <circle r="226" strokeDasharray=".25 4.5" />
        <circle r="205" strokeDasharray="1 7" />
        <circle r="191" />
        {petals('outer', 24, 7.5)}
      </g>
      <g opacity=".66">
        <circle r="151" /><circle r="147" />
        <circle r="139" strokeDasharray="1 4" strokeWidth="1.6" />
        {petals('middle', 12)}
        {petals('bud', 12, 15)}
        {petals('ray', 72)}
        <circle r="103" /><circle r="100.5" />
      </g>
      <g opacity=".85">
        <circle r="95" strokeDasharray=".5 3.65" />
        {petals('leaf', 12, 15)}
        <circle r="72" /><circle r="68" />
        <circle r="62" strokeDasharray=".2 4.7" strokeWidth="1.3" />
      </g>
    </svg>
  )
})

