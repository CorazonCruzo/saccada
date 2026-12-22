import { recoverInterruptedRecords, type ConsentAcceptance, type LabRecord } from '@/core'
import { db } from '@/shared/lib/db'

/**
 * Lab notes and consent on this device. The rules live in `@/core`, this file
 * only reads and writes. Every function takes a database so that tests can use
 * their own.
 */

export async function loadConsent(database = db): Promise<ConsentAcceptance | null> {
  return (await database.consent.get('experimental'))?.acceptance ?? null
}

export async function saveConsent(acceptance: ConsentAcceptance, database = db): Promise<void> {
  await database.consent.put({ key: 'experimental', acceptance })
}

export async function deleteConsent(database = db): Promise<void> {
  await database.consent.delete('experimental')
}

/** Fails if the id is taken: a new record must never replace an old one. */
export async function createLabRecord(record: LabRecord, database = db): Promise<void> {
  await database.labRecords.add(record)
}

export async function saveLabRecord(record: LabRecord, database = db): Promise<void> {
  await database.labRecords.put(record)
}

export async function getLabRecord(id: string, database = db): Promise<LabRecord | undefined> {
  return database.labRecords.get(id)
}

/** Newest first. Sorted by the moment itself: ISO strings from different time zones do not sort as text. */
export async function listLabRecords(database = db): Promise<LabRecord[]> {
  const records = await database.labRecords.toArray()
  return records.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
}

export async function deleteLabRecord(id: string, database = db): Promise<void> {
  await database.labRecords.delete(id)
}

/** Changes the stored version of a record, not a copy read earlier. Returns undefined if it was deleted. */
export async function updateLabRecord(
  id: string, change: (record: LabRecord) => LabRecord, database = db,
): Promise<LabRecord | undefined> {
  return database.transaction('rw', database.labRecords, async () => {
    const record = await database.labRecords.get(id)
    if (!record) return undefined
    const next = change(record)
    if (next !== record) await database.labRecords.put(next)
    return next
  })
}

/** Closes the sessions that were cut off. `activeIds` are running right now, here or in another tab. */
export async function recoverStaleLabRecords(activeIds: readonly string[], database = db): Promise<string[]> {
  return database.transaction('rw', database.labRecords, async () => {
    const started = await database.labRecords.where('status').equals('started').toArray()
    const { updated, recoveredIds } = recoverInterruptedRecords(started, activeIds)
    await database.labRecords.bulkPut(updated)
    return recoveredIds
  })
}

/** Records waiting for a later check, the earliest due first. `includeUpcoming` adds those not due yet. */
export async function listPendingLaterChecks(
  nowIso: string, database = db, { includeUpcoming = false }: { includeUpcoming?: boolean } = {},
): Promise<LabRecord[]> {
  const now = Date.parse(nowIso)
  const due = (record: LabRecord) => {
    const check = record.checks.find(({ moment, outcome }) => moment === 'later' && outcome === 'pending')
    return check ? Date.parse(check.dueAt) : NaN
  }
  const records = await database.labRecords.toArray()
  return records
    .filter(record => includeUpcoming ? !Number.isNaN(due(record)) : due(record) <= now)
    .sort((a, b) => due(a) - due(b))
}
