import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CURRENT_CONSENT_VERSION, appendSetMetrics, createConsentAcceptance, createStartedLabRecord, exportLabRecordsJson,
  finalizeLabRecord, needsConsent, scheduleLaterCheck, upsertCheck, type LabRecord,
} from '@/core'
import { SaccadaDatabase } from '@/shared/lib/db'
import {
  createLabRecord, deleteLabRecord, formatLocalIso, getLabRecord, getTzOffsetMin, holdLabSession, laterCheckDate,
  listActiveLabSessions, listLabRecords, listPendingLaterChecks, loadConsent, recoverStaleLabRecords, saveConsent,
  saveLabRecord, updateLabRecord,
} from '.'

let database: SaccadaDatabase
let count = 0

beforeEach(() => { database = new SaccadaDatabase(`lab-test-${++count}`) })
afterEach(async () => {
  await database.delete()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A fresh connection to the same data, as after closing and opening the app. */
function restart() {
  database.close()
  database = new SaccadaDatabase(database.name)
}

function record(id: string, startedAt = '2026-12-22T10:00:00+07:00'): LabRecord {
  const started = createStartedLabRecord({
    id, consentVersion: CURRENT_CONSENT_VERSION, startedAt, tzOffsetMin: 420,
    app: { version: '0.1.0', commit: 'abc1234', platform: 'android', engine: 'Chrome 143' },
    planned: {
      patternId: 'emdr_set', trajectory: 'horizontal', passesPerSet: 24, cycleDurationMs: 1400, amplitude: 0.75, visualScale: 1,
      soundEnabled: true, hapticEnabled: false, audioFrequencyHz: 196, backgroundId: 'none',
    },
  })
  return appendSetMetrics(started, {
    passesDone: 24, endedBy: 'done', amplitudePx: 146, screenPx: [390, 844], frameP95Ms: 17, framesOver33MsRatio: 0,
  })
}

describe('migration from v2', () => {
  it('keeps every session as it was and adds the new tables', async () => {
    // The schema as it was shipped, not the one from the current code.
    const old = new Dexie(database.name)
    old.version(1).stores({ sessions: '++id, patternId, timestamp' })
    old.version(2).stores({ sessions: '++id, patternId, timestamp' })
    const sessions = Array.from({ length: 40 }, (_, i) => ({
      patternId: i % 2 ? 'trataka' : 'emdr_classic', patternName: 'Trataka', elapsed: 1000 * i, completed: i % 3 === 0,
      timestamp: 1_760_000_000_000 + i, reflectionRating: i % 5, note: `note ${i}`,
      gazePoints: [{ x: i, y: 2, t: 3, dotX: 4, dotY: 5 }],
    }))
    await old.table('sessions').bulkAdd(sessions)
    const before = await old.table('sessions').toArray()
    expect(old.verno).toBe(2)
    old.close()

    await database.open()
    expect(database.verno).toBe(3)
    expect(await database.sessions.toArray()).toEqual(before)
    expect(before).toHaveLength(40)
    expect(await database.sessions.where('patternId').equals('trataka').count()).toBe(20)

    // New rows continue the old numbering.
    const next = await database.sessions.add({ ...sessions[0] })
    expect(next).toBe(41)
    await createLabRecord(record('r1'), database)
    await saveConsent(createConsentAcceptance(CURRENT_CONSENT_VERSION, '2026-12-22T10:00:00Z', true), database)

    restart()
    expect(await database.sessions.count()).toBe(41)
    expect(await getLabRecord('r1', database)).toEqual(record('r1'))
    expect(needsConsent(await loadConsent(database))).toBe(false)
  })
})

describe('recovery after a crash', () => {
  it('closes what was cut off, keeps its data, and leaves a running session alone', async () => {
    const done = finalizeLabRecord(record('done'), 'completed')
    for (const item of [record('lost'), record('live'), done]) await createLabRecord(item, database)
    restart()

    expect(await recoverStaleLabRecords(['live'], database)).toEqual(['lost'])
    expect(await getLabRecord('lost', database)).toEqual({ ...record('lost'), status: 'interrupted', stopReason: 'technical' })
    expect((await getLabRecord('live', database))?.status).toBe('started')
    expect(await getLabRecord('done', database)).toEqual(done)
    expect(await recoverStaleLabRecords(['live'], database)).toEqual([])
  })

  it('learns about sessions in other tabs from the browser locks', async () => {
    const held = new Set<string>()
    vi.stubGlobal('navigator', {
      locks: {
        request: async (name: string, run: () => Promise<void>) => {
          held.add(name)
          await run()
          held.delete(name)
        },
        query: async () => ({ held: [...held, 'someone-else'].map(name => ({ name })) }),
      },
    })
    const release = holdLabSession('r1')
    expect(await listActiveLabSessions()).toEqual(['r1'])
    release()
    await Promise.resolve()
    await Promise.resolve()
    expect(await listActiveLabSessions()).toEqual([])
  })

  it('works without the locks API', async () => {
    vi.stubGlobal('navigator', {})
    expect(() => holdLabSession('r1')()).not.toThrow()
    expect(await listActiveLabSessions()).toEqual([])
  })
})

describe('consent', () => {
  it('is empty at first, then survives a restart, and is asked again for a new version', async () => {
    expect(await loadConsent(database)).toBeNull()
    expect(needsConsent(await loadConsent(database))).toBe(true)
    const acceptance = createConsentAcceptance(CURRENT_CONSENT_VERSION, '2026-12-22T22:30:00+07:00', true)
    await saveConsent(acceptance, database)
    restart()
    expect(await loadConsent(database)).toEqual(acceptance)
    expect(needsConsent(await loadConsent(database))).toBe(false)
    expect(needsConsent(await loadConsent(database), 'next')).toBe(true)
  })
})

describe('records', () => {
  it('are listed by the moment, not by the text of the date', async () => {
    await createLabRecord(record('noon-utc', '2026-12-22T12:00:00Z'), database)
    await createLabRecord(record('evening-bangkok', '2026-12-22T18:30:00+07:00'), database) // 11:30 UTC
    await createLabRecord(record('morning-new-york', '2026-12-22T08:00:00-05:00'), database) // 13:00 UTC
    expect((await listLabRecords(database)).map(({ id }) => id)).toEqual(['morning-new-york', 'noon-utc', 'evening-bangkok'])
  })

  it('are never replaced by a new one, but can be saved and deleted', async () => {
    await createLabRecord(record('r1'), database)
    await expect(createLabRecord(record('r1'), database)).rejects.toThrow()
    await saveLabRecord(finalizeLabRecord(record('r1'), 'stopped', 'enough'), database)
    expect(await getLabRecord('r1', database)).toMatchObject({ status: 'stopped', stopReason: 'enough' })
    await deleteLabRecord('r1', database)
    expect(await listLabRecords(database)).toEqual([])
  })

  it('are updated from their stored version', async () => {
    await createLabRecord(record('r1'), database)
    const result = await updateLabRecord('r1', stored => finalizeLabRecord(stored, 'completed'), database)
    expect(result?.status).toBe('completed')
    expect(await getLabRecord('r1', database)).toEqual(result)
    expect(await updateLabRecord('gone', stored => stored, database)).toBeUndefined()
  })
})

describe('later checks', () => {
  it('are found when due, whatever the time zone, with an option for the upcoming ones', async () => {
    const pending = (id: string, dueAt: string) => scheduleLaterCheck(record(id), 'next_day', dueAt)
    await createLabRecord(pending('due', '2026-12-23T12:00:00+07:00'), database) // 05:00 UTC
    await createLabRecord(pending('earlier', '2026-12-23T04:00:00Z'), database)
    await createLabRecord(pending('upcoming', '2026-12-23T03:00:00-05:00'), database) // 08:00 UTC
    await createLabRecord(record('none'), database)
    await createLabRecord(upsertCheck(pending('answered', '2026-12-23T01:00:00Z'), {
      moment: 'later', delay: 'next_day', dueAt: '2026-12-23T01:00:00Z', answeredAt: '2026-12-23T02:00:00Z', outcome: 'answered', distress: 2,
    }), database)

    const ids = (records: LabRecord[]) => records.map(({ id }) => id)
    expect(ids(await listPendingLaterChecks('2026-12-23T05:00:00Z', database))).toEqual(['earlier', 'due'])
    expect(ids(await listPendingLaterChecks('2026-12-23T11:59:00+07:00', database))).toEqual(['earlier'])
    expect(ids(await listPendingLaterChecks('2026-12-23T05:00:00Z', database, { includeUpcoming: true })))
      .toEqual(['earlier', 'due', 'upcoming'])
  })

  it('come in an hour or the next day, but not at night', () => {
    const local = (day: number, hour: number) => new Date(2026, 11, day, hour, 30)
    expect(laterCheckDate('1h', local(22, 23))).toEqual(local(23, 0))
    expect(laterCheckDate('next_day', local(22, 15))).toEqual(local(23, 15))
    expect(laterCheckDate('next_day', local(22, 23))).toEqual(new Date(2026, 11, 23, 21))
    expect(laterCheckDate('next_day', local(22, 2))).toEqual(new Date(2026, 11, 23, 10))
  })
})

describe('local time', () => {
  it.each([
    [-420, '2026-12-22T22:30:00+07:00', 420], [0, '2026-12-22T15:30:00+00:00', 0],
    [300, '2026-12-22T10:30:00-05:00', -300], [-330, '2026-12-22T21:00:00+05:30', 330], [210, '2026-12-22T12:00:00-03:30', -210],
  ])('getTimezoneOffset() %d gives %s', (browserOffset, iso, offset) => {
    vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(browserOffset)
    const date = new Date('2026-12-22T15:30:00.900Z')
    expect(formatLocalIso(date)).toBe(iso)
    expect(getTzOffsetMin(date)).toBe(offset)
    expect(Date.parse(iso)).toBe(Date.parse('2026-12-22T15:30:00Z'))
    // The core accepts it: a wrong format would throw.
    expect(createStartedLabRecord({ ...record('r1'), startedAt: iso, tzOffsetMin: getTzOffsetMin(date) }).startedAt).toBe(iso)
  })
})

describe('export of stored records', () => {
  it('drops the note by default and keeps it only on request', async () => {
    await saveLabRecord({ ...finalizeLabRecord(record('r1'), 'completed'), note: 'PRIVATE WORDS' }, database)
    restart()
    const records = await listLabRecords(database)
    const exportedAt = '2026-12-22T12:00:00Z'
    expect(records[0].note).toBe('PRIVATE WORDS')
    expect(exportLabRecordsJson(records, { exportedAt })).not.toMatch(/PRIVATE WORDS|"note"/)
    expect(exportLabRecordsJson(records, { exportedAt, includeNotes: true })).toContain('PRIVATE WORDS')
  })
})
