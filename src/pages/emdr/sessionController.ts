import {
  CURRENT_CONSENT_VERSION, appendSetMetrics, computeConfigHash, createConsentAcceptance, createEmdrSession,
  createStartedLabRecord, finalizeLabRecord, needsConsent, reduceEmdrSession, scheduleLaterCheck, upsertCheck,
  type EmdrEvent, type EmdrSessionState, type LabCheck, type LabEffect, type LabRecord, type LaterCheckDelay,
  type SetEnding, type SetMetrics, type StimulusParams,
} from '@/core'
import {
  createLabId, createLabRecord, formatLocalIso, getTzOffsetMin, holdLabSession, laterCheckDate, saveLabRecord,
} from '@/features/lab'
import { storeConsent } from '@/features/safety'
import { getAppMetadata, scheduleLabReminder } from '@/platform'

/** What the screen measured during a set. The core decides how many passes count and how it ended. */
export type SetMeasurements = Omit<SetMetrics, 'passesDone' | 'endedBy' | 'params'>

export interface Answers {
  distress: number | null
  change: number | null
}

export interface PostCheck extends Answers {
  effects: LabEffect[]
  note: string
  later: LaterCheckDelay | null
  reminder: { title: string; body: string }
}

export interface EmdrSnapshot {
  readonly session: EmdrSessionState
  readonly saveFailed: boolean
}

/**
 * Connects the state machine from the core with the notes on this device. It
 * makes no decisions of its own: every step goes through reduceEmdrSession(),
 * and an event refused there changes nothing here.
 */
export class EmdrController {
  private snapshot: EmdrSnapshot
  private listeners = new Set<() => void>()
  private record: LabRecord | null = null
  private before: LabCheck | null = null
  private writes: Promise<unknown> = Promise.resolve()
  private releaseLock = () => {}
  private stopRunningSet: ((ending: SetEnding) => void) | null = null

  constructor(options: { consentAccepted: boolean; params: StimulusParams; saveFailed?: boolean }) {
    this.snapshot = { session: createEmdrSession(options), saveFailed: options.saveFailed ?? false }
  }

  // Arrow functions: React calls both without `this`.
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  getSnapshot = () => this.snapshot

  acceptConsent(age18Confirmed: boolean): void {
    const acceptance = createConsentAcceptance(CURRENT_CONSENT_VERSION, formatLocalIso(new Date()), age18Confirmed)
    if (needsConsent(acceptance) || !this.send({ type: 'CONSENT_ACCEPTED' })) return
    this.write(() => storeConsent(acceptance))
  }

  /** Null means skipped. The record does not exist yet, it is created with the first set. */
  answerBefore(distress: number | null): void {
    if (!this.send(distress === null ? { type: 'PRE_CHECK_SKIPPED' } : { type: 'PRE_CHECK_ANSWERED', distress })) return
    this.before = makeCheck('before', { distress, change: null })
  }

  changeParams(params: Partial<StimulusParams>): void {
    this.send({ type: 'PARAMS_CHANGED', params })
  }

  startSet(): void {
    if (!this.send({ type: 'START_SET' }) || this.record) return
    const now = new Date()
    const started = createStartedLabRecord({
      id: createLabId(),
      consentVersion: CURRENT_CONSENT_VERSION,
      app: getAppMetadata(),
      startedAt: formatLocalIso(now),
      tzOffsetMin: getTzOffsetMin(now),
      planned: this.snapshot.session.frozenParams ?? this.snapshot.session.params,
    })
    const record = this.before ? upsertCheck(started, this.before) : started
    this.record = record
    this.releaseLock = holdLabSession(record.id)
    this.write(() => createLabRecord(record))
  }

  /** The running set hands over its stop, so that leaving the page can end it properly. */
  attachSet(stop: (ending: SetEnding) => void): () => void {
    this.stopRunningSet = stop
    return () => { if (this.stopRunningSet === stop) this.stopRunningSet = null }
  }

  endSet(ending: SetEnding, passesDone: number, measured: SetMeasurements): void {
    const accepted = this.send(
      ending === 'done' ? { type: 'SET_COMPLETED' } : { type: ending === 'user' ? 'USER_STOP_SET' : 'SYSTEM_INTERRUPTED', passesDone },
    )
    const outcome = this.snapshot.session.sets.at(-1)
    if (!accepted || !outcome || !this.record) return
    const metrics: SetMetrics = { ...measured, passesDone: outcome.passesDone, endedBy: outcome.endedBy }
    if (computeConfigHash(outcome.params) !== this.record.configHash) metrics.params = outcome.params
    this.save(appendSetMetrics(this.record, metrics))
  }

  /**
   * Written down as the "after" check: the person may leave before the final
   * one, and a bad moment must not be lost. The final answer replaces it.
   */
  answerBetween(answers: Answers): void {
    if (this.send({ type: 'BETWEEN_CHECK_ANSWERED', ...answers }) && this.record) {
      this.save(upsertCheck(this.record, makeCheck('after', answers)))
    }
  }

  ground(): void { this.send({ type: 'GO_TO_GROUNDING' }) }
  grounded(): void { this.send({ type: 'GROUNDING_DONE' }) }
  finish(): void { this.send({ type: 'FINISH' }) }

  /** With no answers the check counts as skipped. The note and the reminder are kept either way. */
  savePostCheck({ distress, change, effects, note, later, reminder }: PostCheck): void {
    const answers = { distress, change }
    const check = makeCheck('after', answers, effects)
    if (!this.send(check.outcome === 'answered' ? { type: 'POST_CHECK_ANSWERED', ...answers } : { type: 'POST_CHECK_SKIPPED' })) return
    if (!this.record) return

    let record = upsertCheck(this.record, check)
    if (note.trim()) record = { ...record, note: note.trim() }
    if (later) {
      const dueAt = formatLocalIso(laterCheckDate(later, new Date()))
      record = scheduleLaterCheck(record, later, dueAt)
      void scheduleLabReminder(record.id, reminder.title, reminder.body, dueAt)
    }
    this.close(record, this.snapshot.session.groundingDone)
  }

  /** Leaves from anywhere, also when the page itself goes away. */
  leave(): void {
    this.stopRunningSet?.('user')
    this.send({ type: 'EXIT' })
    if (this.record) this.close(this.record, true)
  }

  private close(record: LabRecord, stoppedEarly: boolean): void {
    const { worsening } = this.snapshot.session
    this.save(worsening ? finalizeLabRecord(record, 'stopped', 'worse') : finalizeLabRecord(record, stoppedEarly ? 'stopped' : 'completed'))
    this.releaseLock()
  }

  private send(event: EmdrEvent): boolean {
    const session = reduceEmdrSession(this.snapshot.session, event)
    if (session === this.snapshot.session) return false
    this.update({ session })
    return true
  }

  private save(record: LabRecord): void {
    if (record === this.record) return
    this.record = record
    this.write(() => saveLabRecord(record))
  }

  /** One after another: an older version of the record must not land on top of a newer one. */
  private write(task: () => Promise<void>): void {
    this.writes = this.writes.then(task).catch(() => this.update({ saveFailed: true }))
  }

  private update(change: Partial<EmdrSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...change }
    for (const listener of this.listeners) listener()
  }
}

function makeCheck(moment: 'before' | 'after', { distress, change }: Answers, effects: LabEffect[] = []): LabCheck {
  const now = formatLocalIso(new Date())
  if (distress === null && change === null) return { moment, dueAt: now, outcome: 'skipped' }
  const check: LabCheck = { moment, dueAt: now, answeredAt: now, outcome: 'answered' }
  if (distress !== null) check.distress = distress
  if (change !== null) check.change = change
  if (effects.length) check.effects = effects
  return check
}
