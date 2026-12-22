import type { LabApp, LabCheck, LabEffect, LabRecord, SetMetrics, StimulusParams } from './types'
import { assertIsoTimestamp } from './validation'

export interface LabExportOptions {
  exportedAt: string
  /** Free-text notes leave the device only when the person asks for it. */
  includeNotes?: boolean
}

export interface LabExport {
  exportSchemaVersion: 1
  exportedAt: string
  count: number
  includeNotes: boolean
  records: LabRecord[]
}

/**
 * The export lists every field by name. A field added to the storage later, or
 * left there by another version, does not leak into the file. Adding a field to
 * a type without listing it here is a compile error.
 */
type Fields<T> = Record<keyof T, true>

const APP: Fields<LabApp> = { version: true, commit: true, platform: true, engine: true }
const PARAMS: Fields<StimulusParams> = {
  patternId: true, trajectory: true, passesPerSet: true, cycleDurationMs: true, amplitude: true, visualScale: true,
  soundEnabled: true, hapticEnabled: true, audioFrequencyHz: true, backgroundId: true,
}
const SET: Fields<SetMetrics> = {
  passesDone: true, endedBy: true, amplitudePx: true, screenPx: true, frameP95Ms: true, framesOver33MsRatio: true,
  frameGapCount: true, params: true,
}
const CHECK: Fields<LabCheck> = {
  moment: true, delay: true, dueAt: true, answeredAt: true, outcome: true, distress: true, change: true, effects: true,
}
const EFFECT: Fields<LabEffect> = { kind: true, severity: true }
const RECORD: Fields<Omit<LabRecord, 'note'>> = {
  schemaVersion: true, id: true, consentVersion: true, app: true, startedAt: true, tzOffsetMin: true, status: true,
  stopReason: true, planned: true, configHash: true, sets: true, checks: true,
}

function pick<T extends object>(source: T, fields: Fields<T>): T {
  const result: Partial<T> = {}
  for (const key of Object.keys(fields) as (keyof T)[]) {
    if (source[key] !== undefined) result[key] = source[key]
  }
  return result as T
}

function exportSet(set: SetMetrics): SetMetrics {
  const result = pick(set, SET)
  if (set.params) result.params = pick(set.params, PARAMS)
  return result
}

function exportCheck(check: LabCheck): LabCheck {
  const result = pick(check, CHECK)
  if (check.effects) result.effects = check.effects.map(effect => pick(effect, EFFECT))
  return result
}

function exportRecord(record: LabRecord, includeNotes: boolean): LabRecord {
  const result: LabRecord = {
    ...pick<Omit<LabRecord, 'note'>>(record, RECORD),
    app: pick(record.app, APP),
    planned: pick(record.planned, PARAMS),
    sets: record.sets.map(exportSet),
    checks: record.checks.map(exportCheck),
  }
  if (includeNotes && record.note !== undefined) result.note = record.note
  return result
}

export function exportLabRecordsJson(records: readonly LabRecord[], options: LabExportOptions): string {
  assertIsoTimestamp(options.exportedAt, 'exportedAt')
  const includeNotes = options.includeNotes === true
  const file: LabExport = {
    exportSchemaVersion: 1,
    exportedAt: options.exportedAt,
    count: records.length,
    includeNotes,
    records: records.map(record => exportRecord(record, includeNotes)),
  }
  return JSON.stringify(file, null, 2)
}
