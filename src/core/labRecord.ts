import {
  LAB_EFFECT_KINDS,
  type LabCheck, type LabCheckOutcome, type LabRecord, type LabStatus, type LabStopReason,
  type LaterCheckDelay, type SetMetrics, type StimulusParams,
} from './types'
import { assertIsoTimestamp, isChange, isDistress, isIntegerBetween } from './validation'

/**
 * Lab notes: one record per session, created at the start and extended as it
 * goes, so a crash loses at most the running set. Every function returns a new
 * record, or the same object when there is nothing to change. Invalid data
 * throws: a silently broken record would only be noticed in the export.
 */

/** JSON with sorted keys: the same content always gives the same text. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(item => canonicalJson(item ?? null)).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** FNV-1a, 64 bits, over UTF-8. A fingerprint for grouping sessions, not protection against tampering. */
export function fnv1a64(text: string): string {
  let hash = 0xcbf29ce484222325n
  const add = (byte: number) => { hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n) }
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code < 0x80) add(code)
    else {
      if (code < 0x800) add(0xc0 | code >> 6)
      else {
        if (code < 0x10000) add(0xe0 | code >> 12)
        else {
          add(0xf0 | code >> 18)
          add(0x80 | code >> 12 & 0x3f)
        }
        add(0x80 | code >> 6 & 0x3f)
      }
      add(0x80 | code & 0x3f)
    }
  }
  return hash.toString(16).padStart(16, '0')
}

/** Equal parameters give equal hashes, whatever the order of the keys. */
export function computeConfigHash(planned: StimulusParams): string {
  return fnv1a64(canonicalJson(planned))
}

export type NewLabRecord = Pick<LabRecord, 'id' | 'consentVersion' | 'app' | 'startedAt' | 'tzOffsetMin' | 'planned'>

export function createStartedLabRecord({ id, consentVersion, app, startedAt, tzOffsetMin, planned }: NewLabRecord): LabRecord {
  if (!id) throw new RangeError('id must not be empty')
  if (!consentVersion) throw new RangeError('consentVersion must not be empty')
  assertIsoTimestamp(startedAt, 'startedAt')
  if (!isIntegerBetween(tzOffsetMin, -14 * 60, 14 * 60)) throw new RangeError('tzOffsetMin must be whole minutes within 14 hours')
  return {
    schemaVersion: 1,
    id,
    consentVersion,
    app: { ...app },
    startedAt,
    tzOffsetMin,
    status: 'started',
    planned: { ...planned },
    configHash: computeConfigHash(planned),
    sets: [],
    checks: [],
  }
}

function assertSetMetrics(metrics: SetMetrics): void {
  const { passesDone, amplitudePx, screenPx, frameP95Ms, framesOver33MsRatio, frameGapCount = 0 } = metrics
  const counts = [passesDone, frameGapCount]
  const sizes = [amplitudePx, frameP95Ms, framesOver33MsRatio, ...screenPx]
  if (!counts.every(value => Number.isSafeInteger(value) && value >= 0) ||
    !sizes.every(value => Number.isFinite(value) && value >= 0) || framesOver33MsRatio > 1) {
    throw new RangeError('Invalid set metrics')
  }
}

/** A set that ends after the record was closed is ignored. */
export function appendSetMetrics(record: LabRecord, metrics: SetMetrics): LabRecord {
  assertSetMetrics(metrics)
  if (record.status !== 'started') return record
  const set: SetMetrics = { ...metrics, screenPx: [...metrics.screenPx] }
  if (metrics.params) set.params = { ...metrics.params }
  return { ...record, sets: [...record.sets, set] }
}

function assertCheck(check: LabCheck): void {
  const { moment, delay, outcome, distress, change, effects, answeredAt } = check
  assertIsoTimestamp(check.dueAt, 'dueAt')
  if ((moment === 'later') !== (delay !== undefined)) throw new RangeError('delay belongs to later checks and only to them')
  if (outcome === 'answered') assertIsoTimestamp(answeredAt, 'answeredAt')
  else if (answeredAt !== undefined || distress !== undefined || change !== undefined || effects !== undefined) {
    throw new RangeError(`A ${outcome} check has no answers`)
  }
  if (distress !== undefined && !isDistress(distress)) throw new RangeError('distress must be a whole number from 0 to 10')
  if (change !== undefined && (moment === 'before' || !isChange(change))) {
    throw new RangeError('change must be a whole number from -3 to 3, and never before the practice')
  }
  for (const { kind, severity } of effects ?? []) {
    if (!LAB_EFFECT_KINDS.includes(kind) || !isIntegerBetween(severity, 1, 3)) throw new RangeError('Unknown effect')
  }
}

const OUTCOME_RANK: Record<LabCheckOutcome, number> = { pending: 0, missed: 1, skipped: 1, answered: 2 }

/**
 * Adds a check or replaces the one for the same moment (and delay). An answer
 * can be corrected but never lost: a late "missed" from a timer does not
 * overwrite it. Works on closed records too, the later check comes after the end.
 */
export function upsertCheck(record: LabRecord, check: LabCheck): LabRecord {
  assertCheck(check)
  const copy: LabCheck = { ...check }
  if (check.effects) copy.effects = check.effects.map(effect => ({ ...effect }))
  const index = record.checks.findIndex(({ moment, delay }) => moment === check.moment && delay === check.delay)
  const existing = record.checks[index]
  if (!existing) return { ...record, checks: [...record.checks, copy] }
  if (OUTCOME_RANK[check.outcome] < OUTCOME_RANK[existing.outcome]) return record
  return { ...record, checks: record.checks.map((item, i) => (i === index ? copy : item)) }
}

/** Only one later check waits at a time: choosing another delay replaces the pending one. */
export function scheduleLaterCheck(record: LabRecord, delay: LaterCheckDelay, dueAtIso: string): LabRecord {
  assertIsoTimestamp(dueAtIso, 'dueAt')
  if (record.checks.some(check => check.moment === 'later' && check.delay === delay && check.outcome !== 'pending')) return record
  const checks = record.checks.filter(check => check.moment !== 'later' || check.outcome !== 'pending')
  return { ...record, checks: [...checks, { moment: 'later', delay, dueAt: dueAtIso, outcome: 'pending' }] }
}

/** Closes a started record. A closed one keeps its first ending. */
export function finalizeLabRecord(
  record: LabRecord,
  status: Exclude<LabStatus, 'started'>,
  stopReason?: LabStopReason,
): LabRecord {
  if (record.status !== 'started') return record
  // A session that ran to the end was not stopped by anything.
  return stopReason === undefined || status === 'completed' ? { ...record, status } : { ...record, status, stopReason }
}
