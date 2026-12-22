import type { SetEnding, StimulusParams } from './types'
import { isChange, isDistress, isValidMotion } from './validation'

/**
 * One EMDR-style session as a pure state machine. It decides what may happen
 * next; the shell draws, plays and stores.
 *
 * - A set never starts without consent.
 * - A set starts only on START_SET, which the person sends by hand. Neither the
 *   end of a set nor the return after an interruption starts the next one.
 * - Parameters are frozen for the length of a set.
 * - Worsening closes the way to further sets until the end of the session.
 *
 * An event that does not fit the current phase, or carries invalid values,
 * returns the same state object.
 */
export type EmdrPhase =
  | 'consent_required' | 'pre_check' | 'ready' | 'active_set'
  | 'between_sets' | 'grounding' | 'post_check' | 'complete'

export interface EmdrSetOutcome {
  readonly passesDone: number
  readonly endedBy: SetEnding
  readonly params: Readonly<StimulusParams>
}

export interface EmdrSessionState {
  readonly phase: EmdrPhase
  readonly consentAccepted: boolean
  /** Parameters for the next set. */
  readonly params: Readonly<StimulusParams>
  /** Parameters of the running set. Null outside `active_set`. */
  readonly frozenParams: Readonly<StimulusParams> | null
  readonly sets: readonly EmdrSetOutcome[]
  readonly beforeDistress: number | null
  readonly afterDistress: number | null
  readonly change: number | null
  /** Stays true once detected. The shell offers grounding instead of a new set. */
  readonly worsening: boolean
  readonly groundingDone: boolean
  readonly postCheckDone: boolean
}

export interface CheckAnswers {
  distress?: number | null
  change?: number | null
}

export type EmdrEvent =
  | { type: 'CONSENT_ACCEPTED' }
  | { type: 'PRE_CHECK_ANSWERED'; distress: number }
  | { type: 'PRE_CHECK_SKIPPED' }
  | { type: 'PARAMS_CHANGED'; params: Partial<StimulusParams> }
  | { type: 'START_SET' }
  | { type: 'SET_COMPLETED' }
  | { type: 'USER_STOP_SET'; passesDone: number }
  /** A call, a hidden app, a locked screen, lost audio output. */
  | { type: 'SYSTEM_INTERRUPTED'; passesDone: number }
  | ({ type: 'BETWEEN_CHECK_ANSWERED' } & CheckAnswers)
  /** Available at once, even in the middle of a set. `passesDone` is needed only there, as in EXIT. */
  | { type: 'GO_TO_GROUNDING'; passesDone?: number }
  | { type: 'GROUNDING_DONE' }
  /** No more sets, on to the final check. */
  | { type: 'FINISH' }
  | ({ type: 'POST_CHECK_ANSWERED' } & CheckAnswers)
  | { type: 'POST_CHECK_SKIPPED' }
  /** Leave from anywhere. */
  | { type: 'EXIT'; passesDone?: number }

/** Two points more distress, or "worse" by two or more on the -3..3 scale. */
export function isWorsening(
  beforeDistress: number | null | undefined,
  afterDistress: number | null | undefined,
  change: number | null | undefined,
): boolean {
  return (beforeDistress != null && afterDistress != null && afterDistress - beforeDistress >= 2) ||
    (change != null && change <= -2)
}

export function createEmdrSession(options: { consentAccepted: boolean; params: StimulusParams }): EmdrSessionState {
  if (!isValidMotion(options.params)) throw new RangeError('Invalid stimulus parameters')
  const consentAccepted = options.consentAccepted === true
  return {
    phase: consentAccepted ? 'pre_check' : 'consent_required',
    consentAccepted,
    params: Object.freeze({ ...options.params }),
    frozenParams: null,
    sets: [],
    beforeDistress: null,
    afterDistress: null,
    change: null,
    worsening: false,
    groundingDone: false,
    postCheckDone: false,
  }
}

export function canStartSet(state: EmdrSessionState): boolean {
  return state.consentAccepted === true && !state.worsening &&
    (state.phase === 'ready' || state.phase === 'between_sets')
}

/** Grounding is the next step to offer. It is always available, this only says when to suggest it. */
export function suggestsGrounding(state: EmdrSessionState): boolean {
  return state.worsening && !state.groundingDone && state.phase === 'between_sets'
}

function endSet(state: EmdrSessionState, endedBy: SetEnding, passesDone: number): EmdrSessionState {
  const params = state.frozenParams
  if (state.phase !== 'active_set' || !params) return state
  // A stop must always work, even when the pass count is broken.
  const passes = Number.isFinite(passesDone) ? Math.min(params.passesPerSet, Math.max(0, Math.floor(passesDone))) : 0
  return {
    ...state,
    phase: 'between_sets',
    frozenParams: null,
    sets: [...state.sets, { passesDone: passes, endedBy, params }],
  }
}

function applyAnswers(state: EmdrSessionState, { distress, change }: CheckAnswers): EmdrSessionState {
  if ((distress != null && !isDistress(distress)) || (change != null && !isChange(change))) return state
  return {
    ...state,
    afterDistress: distress ?? null,
    change: change ?? null,
    worsening: state.worsening || isWorsening(state.beforeDistress, distress, change),
  }
}

export function reduceEmdrSession(state: EmdrSessionState, event: EmdrEvent): EmdrSessionState {
  const { phase } = state

  switch (event.type) {
    case 'CONSENT_ACCEPTED':
      return phase === 'consent_required' ? { ...state, phase: 'pre_check', consentAccepted: true } : state

    case 'PRE_CHECK_ANSWERED':
      return phase === 'pre_check' && isDistress(event.distress)
        ? { ...state, phase: 'ready', beforeDistress: event.distress } : state

    case 'PRE_CHECK_SKIPPED':
      return phase === 'pre_check' ? { ...state, phase: 'ready' } : state

    case 'PARAMS_CHANGED': {
      if (phase !== 'consent_required' && phase !== 'pre_check' && phase !== 'ready' && phase !== 'between_sets') return state
      const params = { ...state.params, ...event.params }
      return isValidMotion(params) ? { ...state, params: Object.freeze(params) } : state
    }

    case 'START_SET':
      return canStartSet(state)
        ? { ...state, phase: 'active_set', frozenParams: Object.freeze({ ...state.params }), afterDistress: null, change: null }
        : state

    case 'SET_COMPLETED':
      return endSet(state, 'done', state.frozenParams?.passesPerSet ?? 0)

    case 'USER_STOP_SET':
      return endSet(state, 'user', event.passesDone)

    case 'SYSTEM_INTERRUPTED':
      return endSet(state, 'system', event.passesDone)

    case 'BETWEEN_CHECK_ANSWERED':
      return phase === 'between_sets' ? applyAnswers(state, event) : state

    case 'GO_TO_GROUNDING': {
      if (phase === 'consent_required' || phase === 'grounding' || phase === 'complete') return state
      return { ...endSet(state, 'user', event.passesDone ?? 0), phase: 'grounding' }
    }

    case 'GROUNDING_DONE':
      if (phase !== 'grounding') return state
      // Nothing was shown, or the answer is already known: there is nothing left to ask.
      return { ...state, phase: state.postCheckDone || !state.sets.length ? 'complete' : 'post_check', groundingDone: true }

    case 'FINISH':
      if (phase !== 'ready' && phase !== 'between_sets') return state
      return { ...state, phase: state.sets.length ? 'post_check' : 'complete' }

    case 'POST_CHECK_ANSWERED': {
      if (phase !== 'post_check') return state
      const answered = applyAnswers(state, event)
      if (answered === state) return state
      const worse = isWorsening(state.beforeDistress, event.distress, event.change)
      // Offer grounding once. After it the session ends, it does not go in circles.
      return { ...answered, phase: worse && !state.groundingDone ? 'grounding' : 'complete', postCheckDone: true }
    }

    case 'POST_CHECK_SKIPPED':
      return phase === 'post_check' ? { ...state, phase: 'complete', postCheckDone: true } : state

    case 'EXIT':
      return phase === 'complete' ? state : { ...endSet(state, 'user', event.passesDone ?? 0), phase: 'complete' }
  }
}
