import { describe, expect, it } from 'vitest'
import {
  appendSetMetrics, computeConfigHash, createStartedLabRecord, finalizeLabRecord, fnv1a64, scheduleLaterCheck, upsertCheck,
} from './labRecord'
import type { LabCheck, LabRecord, SetMetrics, StimulusParams } from './types'

const planned: StimulusParams = {
  patternId: 'emdr_classic', trajectory: 'horizontal', passesPerSet: 24, cycleDurationMs: 1400, amplitude: 0.75, visualScale: 1,
  soundEnabled: true, hapticEnabled: false, audioFrequencyHz: 220, backgroundId: 'dial',
}
const metrics: SetMetrics = {
  passesDone: 24, endedBy: 'done', amplitudePx: 146, screenPx: [390, 844], frameP95Ms: 17.2, framesOver33MsRatio: 0.01,
}
const at = (hour: number) => `2026-12-22T${hour}:00:00.000Z`
const before: LabCheck = { moment: 'before', dueAt: at(10), answeredAt: at(10), outcome: 'answered', distress: 4 }

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') Object.values(Object.freeze(value)).forEach(deepFreeze)
  return value
}

const create = () => createStartedLabRecord({
  id: 'r1', consentVersion: '2026-12-v1', app: { version: '0.1.0', commit: 'abc1234', platform: 'android', engine: 'Chrome 143' },
  startedAt: at(10), tzOffsetMin: 180, planned,
})
const record: LabRecord = deepFreeze(create())

describe('computeConfigHash', () => {
  it('matches the published FNV-1a 64 vectors', () => {
    expect(fnv1a64('')).toBe('cbf29ce484222325')
    expect(fnv1a64('a')).toBe('af63dc4c8601ec8c')
    expect(fnv1a64('foobar')).toBe('85944171f73967e8')
  })

  it('hashes UTF-8 bytes', () => {
    const reference = (text: string) => {
      let hash = 0xcbf29ce484222325n
      for (const byte of new TextEncoder().encode(text)) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n)
      return hash.toString(16).padStart(16, '0')
    }
    for (const text of ['é', 'зал', 'त्राटक', '🔥', 'a é ध 🔥']) expect(fnv1a64(text)).toBe(reference(text))
  })

  it('does not depend on the order of the keys', () => {
    const reversed = Object.fromEntries(Object.entries(planned).reverse()) as unknown as StimulusParams
    expect(Object.keys(reversed)).not.toEqual(Object.keys(planned))
    expect(computeConfigHash(reversed)).toBe(computeConfigHash(planned))
    expect(computeConfigHash(planned)).toMatch(/^[0-9a-f]{16}$/)
  })

  it('changes with every parameter', () => {
    const variants: Partial<StimulusParams>[] = [
      {}, { patternId: 'emdr_diagonal' }, { trajectory: 'diagonal' }, { passesPerSet: 25 }, { cycleDurationMs: 1401 },
      { amplitude: 0.76 }, { visualScale: 1.1 }, { soundEnabled: false }, { hapticEnabled: true }, { audioFrequencyHz: 221 },
      { backgroundId: 'zen' },
    ]
    expect(variants).toHaveLength(Object.keys(planned).length + 1)
    expect(new Set(variants.map(change => computeConfigHash({ ...planned, ...change }))).size).toBe(variants.length)
  })
})

describe('createStartedLabRecord', () => {
  it('starts empty, with the hash of what was planned', () => {
    expect(record).toMatchObject({ schemaVersion: 1, id: 'r1', status: 'started', sets: [], checks: [], configHash: computeConfigHash(planned) })
    expect(record).not.toHaveProperty('stopReason')
    expect(record).not.toHaveProperty('note')
    expect(JSON.parse(JSON.stringify(record))).toEqual(record)
  })

  it('keeps its own copy of the parameters', () => {
    const source = { ...planned }
    const own = createStartedLabRecord({ ...record, planned: source })
    source.amplitude = 0.1
    expect(own.planned.amplitude).toBe(0.75)
  })

  it.each([
    { id: '' }, { consentVersion: '' }, { startedAt: '2026-12-22' }, { tzOffsetMin: 0.5 }, { tzOffsetMin: 900 },
  ])('rejects %j', change => {
    expect(() => createStartedLabRecord({ ...record, ...change })).toThrow(RangeError)
  })
})

describe('appendSetMetrics', () => {
  it('adds sets in order without touching the original', () => {
    const second: SetMetrics = { ...metrics, passesDone: 7, endedBy: 'system', frameGapCount: 1, params: { ...planned, passesPerSet: 10 } }
    const next = appendSetMetrics(appendSetMetrics(record, metrics), second)
    expect(next.sets).toEqual([metrics, second])
    expect(record.sets).toEqual([])
    expect(next.sets[1].screenPx).not.toBe(second.screenPx)
    expect(next.sets[1].params).not.toBe(second.params)
  })

  it('ignores a set that arrives after the end', () => {
    const closed = finalizeLabRecord(record, 'stopped', 'enough')
    expect(appendSetMetrics(closed, metrics)).toBe(closed)
  })

  it.each([
    { passesDone: -1 }, { passesDone: 1.5 }, { frameP95Ms: NaN }, { framesOver33MsRatio: 1.2 }, { amplitudePx: Infinity },
    { screenPx: [390, NaN] as [number, number] }, { frameGapCount: -1 },
  ])('rejects %j', change => {
    expect(() => appendSetMetrics(record, { ...metrics, ...change })).toThrow(RangeError)
  })
})

describe('upsertCheck', () => {
  it('keeps one check per moment and delay', () => {
    const after: LabCheck = {
      moment: 'after', dueAt: at(11), answeredAt: at(11), outcome: 'answered', distress: 6, change: -2,
      effects: [{ kind: 'dizziness', severity: 2 }],
    }
    const next = upsertCheck(upsertCheck(record, before), after)
    expect(next.checks).toEqual([before, after])
    expect(upsertCheck(next, { ...before, distress: 5 }).checks).toEqual([{ ...before, distress: 5 }, after])
    expect(next.checks[1].effects).not.toBe(after.effects)
    expect(record.checks).toEqual([])
  })

  it('answers a later check after the session was closed', () => {
    const closed = finalizeLabRecord(scheduleLaterCheck(record, 'next_day', at(20)), 'completed')
    const answered = upsertCheck(closed, {
      moment: 'later', delay: 'next_day', dueAt: at(20), answeredAt: at(21), outcome: 'answered', distress: 3, change: 1,
    })
    expect(answered).toMatchObject({ status: 'completed', checks: [{ outcome: 'answered', distress: 3 }] })
  })

  it('never loses an answer to a late timer, but takes a late answer', () => {
    const answered = upsertCheck(record, before)
    for (const outcome of ['pending', 'skipped', 'missed'] as const) {
      expect(upsertCheck(answered, { moment: 'before', dueAt: at(10), outcome })).toBe(answered)
    }
    const missed = upsertCheck(record, { moment: 'before', dueAt: at(10), outcome: 'missed' })
    expect(upsertCheck(missed, { moment: 'before', dueAt: at(10), outcome: 'pending' })).toBe(missed)
    expect(upsertCheck(missed, before).checks).toEqual([before])
  })

  it.each<[string, Partial<LabCheck>]>([
    ['a delay on a check before the practice', { delay: '1h' }],
    ['a later check without a delay', { moment: 'later' }],
    ['a change asked before the practice', { change: 0 }],
    ['distress off the scale', { distress: 11 }],
    ['a fractional distress', { distress: 4.5 }],
    ['a change off the scale', { moment: 'after', change: -4 }],
    ['an answer without its time', { answeredAt: undefined }],
    ['a skipped check with an answer', { outcome: 'skipped' }],
    ['a due time without a zone', { dueAt: '2026-12-22T10:00:00' }],
    ['free text instead of an effect', { effects: [{ kind: 'my private story' as 'other', severity: 1 }] }],
  ])('rejects %s', (_, change) => {
    expect(() => upsertCheck(record, { ...before, ...change })).toThrow(RangeError)
  })
})

describe('scheduleLaterCheck', () => {
  it('keeps a single pending later check', () => {
    const tomorrow = scheduleLaterCheck(upsertCheck(record, before), 'next_day', at(20))
    expect(tomorrow.checks).toEqual([before, { moment: 'later', delay: 'next_day', dueAt: at(20), outcome: 'pending' }])
    const hour = scheduleLaterCheck(tomorrow, '1h', at(11))
    expect(hour.checks).toEqual([before, { moment: 'later', delay: '1h', dueAt: at(11), outcome: 'pending' }])
    expect(scheduleLaterCheck(hour, '1h', at(12)).checks[1].dueAt).toBe(at(12))
  })

  it('does not ask again what was already answered', () => {
    const answered = upsertCheck(record, { moment: 'later', delay: '1h', dueAt: at(11), answeredAt: at(12), outcome: 'answered', change: 0 })
    expect(scheduleLaterCheck(answered, '1h', at(13))).toBe(answered)
    expect(scheduleLaterCheck(answered, 'next_day', at(20)).checks).toHaveLength(2)
  })

  it('needs a real moment', () => {
    expect(() => scheduleLaterCheck(record, '1h', 'tomorrow')).toThrow(RangeError)
  })
})

describe('finalizeLabRecord', () => {
  it('closes once, with the reason', () => {
    const stopped = finalizeLabRecord(record, 'stopped', 'worse')
    expect(stopped).toMatchObject({ status: 'stopped', stopReason: 'worse' })
    expect(finalizeLabRecord(stopped, 'completed')).toBe(stopped)
    expect(record.status).toBe('started')
  })

  it('a completed session has no stop reason', () => {
    expect(finalizeLabRecord(record, 'completed', 'enough')).not.toHaveProperty('stopReason')
    expect(finalizeLabRecord(record, 'stopped')).not.toHaveProperty('stopReason')
  })
})
