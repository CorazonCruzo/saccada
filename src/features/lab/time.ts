import type { LaterCheckDelay } from '@/core'

/** Minutes to add to UTC to get local time, 180 for UTC+3. Zero, never minus zero. */
export function getTzOffsetMin(date: Date): number {
  return 0 - date.getTimezoneOffset()
}

/** Local time with its zone, for example 2026-12-22T22:30:00+07:00. */
export function formatLocalIso(date: Date): string {
  const offset = getTzOffsetMin(date)
  const local = new Date(date.getTime() + offset * 60_000).toISOString().slice(0, 19)
  const pad = (value: number) => String(value).padStart(2, '0')
  const minutes = Math.abs(offset)
  return `${local}${offset < 0 ? '-' : '+'}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

const EARLIEST_HOUR = 10
const LATEST_HOUR = 21

/** In an hour, or the next day at the same time. A practice at night must not lead to a reminder at night. */
export function laterCheckDate(delay: LaterCheckDelay, now: Date): Date {
  if (delay === '1h') return new Date(now.getTime() + 3_600_000)
  const due = new Date(now)
  due.setDate(due.getDate() + 1)
  if (due.getHours() < EARLIEST_HOUR) due.setHours(EARLIEST_HOUR, 0, 0, 0)
  else if (due.getHours() >= LATEST_HOUR) due.setHours(LATEST_HOUR, 0, 0, 0)
  return due
}
