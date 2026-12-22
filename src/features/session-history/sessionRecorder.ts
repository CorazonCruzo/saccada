import type { LastSession } from '@/entities/session'
import { db, type SessionRecord } from '@/shared/lib/db'

/** Anything shorter is an accidental start: it is neither kept nor shown. */
export const MIN_SESSION_MS = 1000

const SAVE_EVERY_MS = 10_000

/**
 * Keeps one record of a running practice from its first second, so that a crash
 * or a closed tab does not lose it. Never throws: a practice goes on without storage.
 */
export class SessionRecorder {
  /** Known once the first write is over. */
  id: number | undefined
  startedAt = 0
  private nextSaveAt = MIN_SESSION_MS
  private writes: Promise<void> = Promise.resolve()

  start(record: Omit<SessionRecord, 'id'>) {
    this.startedAt = record.timestamp
    this.write(async () => { this.id = await db.sessions.add(record) })
  }

  /** Called several times a second, writes every ten seconds. */
  progress(elapsed: number) {
    if (elapsed >= this.nextSaveAt) this.pause(elapsed)
  }

  /** The practice may go on, or the system may close the app now. */
  pause(elapsed: number) {
    this.nextSaveAt = Math.max(MIN_SESSION_MS, elapsed + SAVE_EVERY_MS)
    this.write(() => this.update({ elapsed }))
  }

  /** Too short a practice leaves no record. */
  finish(changes: Partial<SessionRecord> & { elapsed: number }) {
    this.write(async () => {
      if (changes.elapsed >= MIN_SESSION_MS) await this.update(changes)
      else if (this.id !== undefined) await db.sessions.delete(this.id)
    })
  }

  private async update(changes: Partial<SessionRecord> & { elapsed: number }) {
    if (this.id !== undefined) await db.sessions.update(this.id, { ...changes, elapsed: Math.round(changes.elapsed) })
  }

  private write(task: () => Promise<void>) {
    this.writes = this.writes.then(task).catch(reportFailure)
  }
}

function reportFailure(error: unknown) {
  console.error('[Saccada] Failed to save session:', error)
}

/**
 * Brings the record of a finished practice up to date. Adds one only if the
 * recorder could not, and never brings back a record deleted from the history.
 */
export async function saveSession({ dbId, ...session }: LastSession): Promise<void> {
  try {
    if (dbId !== undefined) {
      await db.sessions.update(dbId, session)
      return
    }
    await db.transaction('rw', db.sessions, async () => {
      const saved = await db.sessions.where('timestamp').equals(session.timestamp).first()
      if (saved) await db.sessions.update(saved.id, session)
      else await db.sessions.add(session)
    })
  } catch (error) {
    reportFailure(error)
  }
}
