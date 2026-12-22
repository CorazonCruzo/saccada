import { describe, expect, it } from 'vitest'
import { exportLabRecordsJson, type LabExport } from './exportJson'
import type { LabRecord } from './types'

const exportedAt = '2026-12-22T12:00:00.000Z'
const NOTE = 'Вспоминала тот вечер "дословно"'

const withoutNote: LabRecord = {
  schemaVersion: 1, id: 'r1', consentVersion: '2026-12-v1',
  app: { version: '0.1.0', commit: 'abc1234', platform: 'android', engine: 'Chrome 143' },
  startedAt: '2026-12-22T10:00:00Z', tzOffsetMin: 180, status: 'stopped', stopReason: 'worse',
  planned: {
    patternId: 'emdr_classic', trajectory: 'horizontal', passesPerSet: 24, cycleDurationMs: 1400, amplitude: 0.75, visualScale: 1,
    soundEnabled: true, hapticEnabled: false, audioFrequencyHz: 220, backgroundId: 'dial',
  },
  configHash: '0123456789abcdef',
  sets: [{
    passesDone: 7, endedBy: 'user', amplitudePx: 146, screenPx: [390, 844], frameP95Ms: 17, framesOver33MsRatio: 0, frameGapCount: 1,
    params: {
      patternId: 'emdr_classic', trajectory: 'horizontal', passesPerSet: 10, cycleDurationMs: 1400, amplitude: 0.5, visualScale: 1,
      soundEnabled: true, hapticEnabled: false, audioFrequencyHz: 220, backgroundId: 'dial',
    },
  }],
  checks: [
    { moment: 'before', dueAt: '2026-12-22T10:00:00Z', answeredAt: '2026-12-22T10:00:00Z', outcome: 'answered', distress: 4 },
    {
      moment: 'later', delay: '1h', dueAt: '2026-12-22T11:00:00Z', answeredAt: '2026-12-22T11:05:00Z', outcome: 'answered',
      distress: 6, change: -2, effects: [{ kind: 'dizziness', severity: 2 }],
    },
  ],
}
const record: LabRecord = { ...withoutNote, note: NOTE }

const parse = (json: string) => JSON.parse(json) as LabExport

describe('exportLabRecordsJson', () => {
  it('leaves the notes out by default, physically', () => {
    for (const json of [
      exportLabRecordsJson([record], { exportedAt }),
      exportLabRecordsJson([record], { exportedAt, includeNotes: false }),
      exportLabRecordsJson([record], { exportedAt, includeNotes: 'yes' as unknown as boolean }),
    ]) {
      expect(json).not.toContain('Вспоминала')
      expect(json).not.toContain('"note"')
      expect(parse(json)).toEqual({ exportSchemaVersion: 1, exportedAt, count: 1, includeNotes: false, records: [withoutNote] })
    }
  })

  it('includes them when asked', () => {
    const quiet: LabRecord = { ...withoutNote, id: 'r2' }
    expect(parse(exportLabRecordsJson([record, quiet], { exportedAt, includeNotes: true }))).toEqual({
      exportSchemaVersion: 1, exportedAt, count: 2, includeNotes: true, records: [record, quiet],
    })
  })

  it('never exports a field it does not know, at any depth', () => {
    const secret = { gaze: 'SECRET' }
    const dirty = {
      ...record, ...secret,
      app: { ...record.app, ...secret },
      planned: { ...record.planned, ...secret },
      sets: record.sets.map(set => ({ ...set, ...secret, params: { ...set.params!, ...secret } })),
      checks: record.checks.map(check => ({ ...check, ...secret, effects: check.effects?.map(effect => ({ ...effect, ...secret })) })),
    }
    const json = exportLabRecordsJson([dirty], { exportedAt })
    expect(json).not.toContain('SECRET')
    expect(parse(json).records).toEqual([withoutNote])
  })

  it('does not change the records and gives the same text every time', () => {
    const snapshot = structuredClone(record)
    expect(exportLabRecordsJson([record], { exportedAt })).toBe(exportLabRecordsJson([record], { exportedAt }))
    expect(record).toEqual(snapshot)
  })

  it('works with no records and needs a real export time', () => {
    expect(parse(exportLabRecordsJson([], { exportedAt }))).toMatchObject({ count: 0, records: [] })
    expect(() => exportLabRecordsJson([], { exportedAt: 'now' })).toThrow(RangeError)
  })
})
