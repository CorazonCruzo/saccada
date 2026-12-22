import type { CSSProperties } from 'react'
import { BINDU_HEX, type EmdrBinduPreset } from './settings'

interface EmdrHorizonBarProps {
  activeEar: 'left' | 'right' | null
  binduPreset: EmdrBinduPreset
  label: string
  leftLabel?: string
  rightLabel?: string
  compact?: boolean
}

/**
 * Engraved Atlantis horizon bar with two chamfered diamond edge beacons and a
 * luminous live bindu. Rests gently centered (or drifts calmly), and physically
 * glides left <-> right during the stereo ear test so sound & gaze stay linked.
 */
export function EmdrHorizonBar({
  activeEar,
  binduPreset,
  label,
  leftLabel,
  rightLabel,
  compact = false,
}: EmdrHorizonBarProps) {
  const color = BINDU_HEX[binduPreset]
  const style = { '--emdr-dot': color } as CSSProperties

  return (
    <div
      className={`emdr-horizon${compact ? ' emdr-horizon--compact' : ''}`}
      data-ear={activeEar ?? 'idle'}
      style={style}
      aria-label={label}
      role="img"
    >
      <span className="emdr-horizon__beacon emdr-horizon__beacon--left" title={leftLabel} aria-hidden="true" />
      <span className="emdr-horizon__track" aria-hidden="true">
        <span className="emdr-horizon__ticks" />
        <span className="emdr-horizon__dot" />
      </span>
      <span className="emdr-horizon__beacon emdr-horizon__beacon--right" title={rightLabel} aria-hidden="true" />
    </div>
  )
}
