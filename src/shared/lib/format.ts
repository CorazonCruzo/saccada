/** Format milliseconds as M:SS for timer display */
export function formatTimer(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

/** Format milliseconds as human-readable label: "30s", "1m", "1m 30s" */
export function formatDurationLabel(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes === 0) return `${seconds}s`
  if (seconds === 0) return `${minutes}m`
  return `${minutes}m ${seconds}s`
}

/** Locale-aware short durations, including stopwatch mode. */
export function practiceDuration(ms: number, locale: string): string {
  if (ms === 0) return '∞'
  const format = (unit: 'minute' | 'second', n: number) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(n)
  const minutes = Math.floor(ms / 60_000)
  const seconds = Math.floor(ms / 1000) % 60
  return [minutes && format('minute', minutes), seconds && format('second', seconds)].filter(Boolean).join(' ')
}
