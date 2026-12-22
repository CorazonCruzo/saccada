import { finalizeLabRecord } from './labRecord'
import type { LabRecord } from './types'

export interface RecoveryResult {
  /** Changed records only, ready to be written back. */
  updated: LabRecord[]
  recoveredIds: string[]
}

/**
 * A record that is still `started` when the app opens belongs to a session that
 * was cut off. Everything it had collected is kept.
 *
 * Pass the ids of sessions running right now, for example in another tab.
 */
export function recoverInterruptedRecords(records: readonly LabRecord[], activeIds: readonly string[] = []): RecoveryResult {
  const updated = records
    .filter(({ id, status }) => status === 'started' && !activeIds.includes(id))
    .map(record => finalizeLabRecord(record, 'interrupted', 'technical'))
  return { updated, recoveredIds: updated.map(({ id }) => id) }
}
