import { memo, useId } from 'react'

/** Three inclined circles inside a segmented bronze equator. In the player
 * only the fine outer scale turns, so the gaze point stays undisturbed. */
export const Armillary = memo(function Armillary({ interactive }: { interactive?: boolean }) {
  const id = useId()
  const bronze = `url(#${id}-metal)`
  return (
    <span className="mandala armillary" aria-hidden="true">
      <span className="armature">
        <svg viewBox="-250 -250 500 500" fill="none" stroke="currentColor">
          <defs>
            <linearGradient className="bronze" id={id + '-metal'} x1=".14" x2=".87" y1=".11" y2=".86">
              <stop stopColor="#8c663e" />
              <stop offset=".16" stopColor="#fff1b6" />
              <stop offset=".31" stopColor="#af8150" />
              <stop offset=".49" stopColor="#745238" />
              <stop offset=".68" stopColor="#e6ac65" />
              <stop offset=".81" stopColor="#fff3c6" />
              <stop offset="1" stopColor="#ac8152" />
            </linearGradient>
            <path id={id + '-arc'} d="M-43 -194 A199 199 0 0 1 43 -194 L48 -200 45 -209
              A214 214 0 0 0 -45 -209 L-48 -200Z" />
            <g id={id + '-inlay'}>
              <use href={'#' + id + '-arc'} fill="var(--inlay, #10191c)" stroke="var(--inlay-edge, #0a1111)" strokeWidth="5" />
              <use href={'#' + id + '-arc'} fill="var(--inlay-tint, #543e2c)" fillOpacity=".42" strokeWidth="1.7" />
              <path d="M-46 -203Q0 -214 46 -203 M-42 -199L-25 -202 -20 -207H-5L0 -202
                5 -207H20L25 -202 42 -199 M-15 -203H-10L-5 -198H5L10 -203H15" />
              <path d="M-42 -197L-25 -200M25 -200L42 -197" strokeWidth="2.4" strokeDasharray=".8 3" />
              <path d="M-2.3 -211L0 -214L2.3 -211L0 -208Z" fill="currentColor" />
            </g>
          </defs>
          <circle r="235" strokeWidth=".95" opacity=".84" />
          <circle r="244" strokeWidth="2.3" strokeDasharray=".9 6.196" opacity=".57" />
          <circle r="225" strokeWidth=".8" opacity=".55" />
          <circle r="211" stroke={bronze} strokeWidth="1.8" />
          <circle r="192" stroke={bronze} />
          <g className="engraving" stroke={bronze}>
            {Array.from({ length: 12 }, (_, i) => (
              <g key={i} transform={`rotate(${i * 30})`}>
                <use href={'#' + id + '-inlay'} transform="rotate(15)" />
                <path d="M0 -246V-217L-6 -210V-203L0 -190L6 -203V-210L0 -217 M0 -200V-211" />
                <path d="M0 -184V-176M-8 -212V-220H8V-212" opacity=".77" />
              </g>
            ))}
          </g>
          {interactive && (
            <g className="day-marks" stroke="currentColor">
              <defs>
                <radialGradient id={id + '-sun'}>
                  <stop stopColor="#fff" />
                  <stop offset=".11" stopColor="#fffde1" stopOpacity=".96" />
                  <stop offset=".4" stopColor="#fffac7" stopOpacity=".54" />
                  <stop offset="1" stopColor="#fff3ac" stopOpacity="0" />
                </radialGradient>
                <g id={id + '-glint'} stroke="none">
                  <circle r="26" fill={`url(#${id}-sun)`} />
                  <path d="M0 -14Q1 -1 23 0Q1 1 0 14Q-1 1 -23 0Q-1 -1 0 -14Z" fill="#fff" />
                </g>
              </defs>
              {Array.from({ length: 6 }, (_, i) => (
                <g key={i} transform={`rotate(${i * 60})`}>
                  <path d="M-68 -222 A232 232 0 0 1 -10 -232 M10 -232 A232 232 0 0 1 68 -222" />
                  <path d="M0 -184V-156 M-5 -169H5" strokeWidth=".85" />
                  <path d="M0 -172L3 -166 0 -152 -3 -166Z" fill="#fffdf2" />
                  <path d="M0 -171V-154L-3 -166Z" fill="currentColor" stroke="none" />
                  <use href={'#' + id + '-glint'} y="-185" />
                  <path d="M-6 -231L0 -222 6 -231" stroke={bronze} strokeWidth="1.6" />
                </g>
              ))}
            </g>
          )}
          <circle r="105" stroke={bronze} opacity=".65" />
          <circle r="95" strokeDasharray=".65 4.325" strokeWidth="2" opacity=".74" />
        </svg>
        {/* Rotate only the orbits, keeping the engravings on a still layer. */}
        <svg className="orbits" viewBox="-250 -250 500 500" fill="none" stroke="currentColor">
          {[0,60,120].map(angle => (
            <g key={angle} transform={`rotate(${angle})`}>
              <ellipse rx="182" ry="116" stroke={bronze} strokeWidth="1.8" />
              <ellipse rx="178" ry="112" opacity=".48" strokeWidth=".95" />
              <ellipse rx="173" ry="107" strokeWidth="1.5" strokeDasharray="1 6.4" opacity=".68" />
              {interactive && <use className="day-glint" href={'#' + id + '-glint'} x="182" transform="rotate(90 182 0)" />}
              <circle cx="182" r="3" fill="currentColor" />
              <circle cx="-182" r="3" fill="currentColor" />
            </g>
          ))}
        </svg>
      </span>
      <svg className="dial-scale" viewBox="-250 -250 500 500" stroke="currentColor" fill="none">
        <circle r="220" strokeDasharray="1 3.8" strokeWidth="5" opacity=".74" />
        <circle r="184" strokeWidth=".85" opacity=".72" />
        <circle r="188" strokeWidth="2.3" strokeDasharray=".85 4.07" />
        <g className="current">
          <circle r="228" strokeWidth="2" strokeDasharray="59 6 4 6 4 99.07" />
          <circle r="193" strokeWidth="1.8" strokeDasharray="46 18 10 129.16" />
        </g>
        {!interactive && <circle r="235" strokeWidth="6" strokeDasharray="5 118.05" />}
      </svg>
    </span>
  )
})
