/**
 * Frame intervals of one set. The shell measures them with its own clock and
 * passes in the deltas.
 *
 * A delta over 250 ms is a gap: a call, a hidden tab, a frozen phone. It says
 * nothing about how smooth the motion was, so it stays out of the percentile
 * and the ratio. It is never dropped silently: `gapCount` and `longestGapMs`
 * report it next to them.
 */

export const FRAME_GAP_MS = 250
export const SLOW_FRAME_MS = 33

export interface FrameStats {
  deltas: number[]
  slowCount: number
  gapCount: number
  longestGapMs: number
}

export interface FrameSummary {
  p95Ms: number
  /** Share of frames longer than 33 ms, 0..1. */
  over33MsRatio: number
  /** Frames behind the two numbers above, without gaps. */
  sampleCount: number
  gapCount: number
  longestGapMs: number
}

export function createFrameStats(): FrameStats {
  return { deltas: [], slowCount: 0, gapCount: 0, longestGapMs: 0 }
}

/**
 * Adds one interval in place and returns the same object: this runs every
 * frame and must not leave garbage behind. Zero, negative and non-finite deltas
 * are clock errors, not frames.
 */
export function recordFrameDelta(stats: FrameStats, deltaMs: number): FrameStats {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return stats
  if (deltaMs > FRAME_GAP_MS) {
    stats.gapCount++
    stats.longestGapMs = Math.max(stats.longestGapMs, deltaMs)
    return stats
  }
  stats.deltas.push(deltaMs)
  if (deltaMs > SLOW_FRAME_MS) stats.slowCount++
  return stats
}

/** The percentile uses the nearest rank, so it is always an interval that really happened. */
export function summarizeFrameStats(stats: FrameStats): FrameSummary {
  const sampleCount = stats.deltas.length
  const sorted = [...stats.deltas].sort((a, b) => a - b)
  return {
    p95Ms: sorted[Math.ceil(sampleCount * 0.95) - 1] ?? 0,
    over33MsRatio: sampleCount ? stats.slowCount / sampleCount : 0,
    sampleCount,
    gapCount: stats.gapCount,
    longestGapMs: stats.longestGapMs,
  }
}
