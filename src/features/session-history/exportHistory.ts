import { exportLabRecordsJson, type LabExportOptions, type LabRecord } from '@/core'
import { formatLocalIso } from '@/features/lab'
import type { SessionRecord } from '@/shared/lib/db'
import { MIN_SESSION_MS } from './sessionRecorder'

/** Fields are listed by name, so nothing added to the storage later leaks into the file. */
function exportSession(session: SessionRecord, includeNotes: boolean) {
  return {
    patternId: session.patternId,
    date: formatLocalIso(new Date(session.timestamp)),
    elapsedMs: session.elapsed,
    completed: session.completed,
    reflectionRating: session.reflectionRating,
    change: session.change,
    speed: session.speed,
    visualScale: session.visualScale,
    note: includeNotes ? session.note : undefined,
  }
}

/**
 * The lab notes in their usual format, with the history of the twelve practices
 * next to them. Gaze coordinates stay on the device.
 */
export function exportAllJson(records: readonly LabRecord[], sessions: readonly SessionRecord[], options: LabExportOptions): string {
  const history = sessions
    .filter(session => session.elapsed >= MIN_SESSION_MS)
    .map(session => exportSession(session, options.includeNotes === true))
  return JSON.stringify({ ...JSON.parse(exportLabRecordsJson(records, options)) as object, history }, null, 2)
}
