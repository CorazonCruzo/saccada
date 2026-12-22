import { expect, it } from 'vitest'
import { appendSetMetrics, createStartedLabRecord, finalizeLabRecord, scheduleLaterCheck } from './labRecord'
import { recoverInterruptedRecords } from './recovery'
import type { LabRecord } from './types'

function started(id: string): LabRecord {
  const record = createStartedLabRecord({
    id, consentVersion: '2026-12-v1', app: { version: '0.1.0', commit: 'abc1234', platform: 'web', engine: 'Firefox 146' },
    startedAt: '2026-12-22T10:00:00Z', tzOffsetMin: 180,
    planned: {
      patternId: 'emdr_classic', trajectory: 'horizontal', passesPerSet: 24, cycleDurationMs: 1400, amplitude: 0.75, visualScale: 1,
      soundEnabled: true, hapticEnabled: false, audioFrequencyHz: 220, backgroundId: 'dial',
    },
  })
  const played = appendSetMetrics(record, {
    passesDone: 24, endedBy: 'done', amplitudePx: 146, screenPx: [390, 844], frameP95Ms: 17, framesOver33MsRatio: 0,
  })
  return { ...scheduleLaterCheck(played, 'next_day', '2026-12-23T10:00:00Z'), note: 'my words' }
}

it('closes only the records that were cut off and keeps everything they had', () => {
  const lost = started('lost')
  const records = [finalizeLabRecord(started('done'), 'completed'), lost, finalizeLabRecord(started('left'), 'stopped', 'enough')]
  const snapshot = structuredClone(records)
  const { updated, recoveredIds } = recoverInterruptedRecords(records)

  expect(recoveredIds).toEqual(['lost'])
  expect(updated).toEqual([{ ...lost, status: 'interrupted', stopReason: 'technical' }])
  expect(updated[0]).toMatchObject({ sets: [{ passesDone: 24 }], checks: [{ outcome: 'pending' }], note: 'my words' })
  expect(records).toEqual(snapshot)
})

it('is safe to run twice', () => {
  const { updated } = recoverInterruptedRecords([started('a'), started('b')])
  expect(updated).toHaveLength(2)
  expect(recoverInterruptedRecords(updated)).toEqual({ updated: [], recoveredIds: [] })
  expect(recoverInterruptedRecords([])).toEqual({ updated: [], recoveredIds: [] })
})

it('leaves a session running in another tab alone', () => {
  expect(recoverInterruptedRecords([started('a'), started('live')], ['live']).recoveredIds).toEqual(['a'])
})
