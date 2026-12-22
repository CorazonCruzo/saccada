import { describe, expect, it } from 'vitest'
import {
  canStartSet, createEmdrSession, isWorsening, reduceEmdrSession, suggestsGrounding,
  type EmdrEvent, type EmdrPhase, type EmdrSessionState,
} from './emdrMachine'
import type { StimulusParams } from './types'

const params: StimulusParams = {
  patternId: 'emdr_classic', trajectory: 'horizontal', passesPerSet: 24, cycleDurationMs: 1400, amplitude: 0.75, visualScale: 1,
  soundEnabled: true, hapticEnabled: false, audioFrequencyHz: 220, backgroundId: 'dial',
}

const start = (consentAccepted = true) => createEmdrSession({ consentAccepted, params })
const run = (state: EmdrSessionState, ...events: EmdrEvent[]) => events.reduce(reduceEmdrSession, state)

const before = (distress: number): EmdrEvent => ({ type: 'PRE_CHECK_ANSWERED', distress })
const between = (distress?: number, change?: number): EmdrEvent => ({ type: 'BETWEEN_CHECK_ANSWERED', distress, change })
const after = (distress?: number, change?: number): EmdrEvent => ({ type: 'POST_CHECK_ANSWERED', distress, change })
const START: EmdrEvent = { type: 'START_SET' }
const DONE: EmdrEvent = { type: 'SET_COMPLETED' }
const FINISH: EmdrEvent = { type: 'FINISH' }
const GROUND: EmdrEvent = { type: 'GO_TO_GROUNDING' }
const GROUNDED: EmdrEvent = { type: 'GROUNDING_DONE' }

const ready = run(start(), before(4))
const active = run(ready, START)
const rested = run(active, DONE)

/** One state in every phase. */
const states: Record<EmdrPhase, EmdrSessionState> = {
  consent_required: start(false),
  pre_check: start(),
  ready,
  active_set: active,
  between_sets: rested,
  grounding: run(rested, GROUND),
  post_check: run(rested, FINISH),
  complete: run(rested, FINISH, { type: 'POST_CHECK_SKIPPED' }),
}

const everyEvent: EmdrEvent[] = [
  { type: 'CONSENT_ACCEPTED' }, before(4), { type: 'PRE_CHECK_SKIPPED' }, { type: 'PARAMS_CHANGED', params: { amplitude: 0.5 } },
  START, DONE, { type: 'USER_STOP_SET', passesDone: 3 }, { type: 'SYSTEM_INTERRUPTED', passesDone: 3 },
  between(4, 0), between(9, -3), GROUND, GROUNDED, FINISH, after(4, 0), after(9, -3), { type: 'POST_CHECK_SKIPPED' }, { type: 'EXIT' },
]

it('the sample states are in the phases they are named after', () => {
  for (const [phase, state] of Object.entries(states)) expect(state.phase).toBe(phase)
})

describe('the usual way', () => {
  it('consent, a check, sets by hand, a final check', () => {
    let state = start(false)
    const phases = [state.phase]
    for (const event of [{ type: 'CONSENT_ACCEPTED' }, before(5), START, DONE, between(4, 1), START, DONE, FINISH, after(3, 2)] as EmdrEvent[]) {
      state = reduceEmdrSession(state, event)
      phases.push(state.phase)
    }
    expect(phases).toEqual([
      'consent_required', 'pre_check', 'ready', 'active_set', 'between_sets', 'between_sets', 'active_set', 'between_sets',
      'post_check', 'complete',
    ])
    expect(state).toMatchObject({ beforeDistress: 5, afterDistress: 3, change: 2, worsening: false })
    expect(state.sets.map(({ passesDone, endedBy }) => [passesDone, endedBy])).toEqual([[24, 'done'], [24, 'done']])
  })

  it('both checks can be skipped', () => {
    expect(run(start(), { type: 'PRE_CHECK_SKIPPED' })).toMatchObject({ phase: 'ready', beforeDistress: null })
    expect(states.complete).toMatchObject({ phase: 'complete', afterDistress: null })
  })

  it('does not ask how it went when nothing was shown', () => {
    expect(run(ready, FINISH).phase).toBe('complete')
    expect(run(ready, GROUND, GROUNDED).phase).toBe('complete')
  })
})

describe('consent', () => {
  it('no event leads around it', () => {
    for (const event of everyEvent) {
      const { phase } = reduceEmdrSession(start(false), event)
      const expected = event.type === 'CONSENT_ACCEPTED' ? 'pre_check' : event.type === 'EXIT' ? 'complete' : 'consent_required'
      expect(phase, event.type).toBe(expected)
    }
  })

  it('a damaged state without consent still cannot start a set', () => {
    for (const state of [ready, rested]) {
      const damaged = { ...state, consentAccepted: false }
      expect(canStartSet(damaged)).toBe(false)
      expect(reduceEmdrSession(damaged, START)).toBe(damaged)
    }
  })
})

describe('a running set', () => {
  it('has frozen parameters', () => {
    expect(active.frozenParams).toEqual(params)
    expect(Object.isFrozen(active.frozenParams)).toBe(true)
    expect(run(active, { type: 'PARAMS_CHANGED', params: { amplitude: 0.2 } })).toBe(active)
  })

  it('new parameters apply to the next set and each set remembers its own', () => {
    const state = run(rested, { type: 'PARAMS_CHANGED', params: { passesPerSet: 10 } }, START)
    expect(state.frozenParams?.passesPerSet).toBe(10)
    expect(run(state, DONE).sets.map(set => [set.passesDone, set.params.passesPerSet])).toEqual([[24, 24], [10, 10]])
  })

  it('does not depend on the object it was created from', () => {
    const source = { ...params }
    const state = createEmdrSession({ consentAccepted: true, params: source })
    source.amplitude = 0.1
    expect(state.params.amplitude).toBe(0.75)
  })

  it('invalid parameters are refused', () => {
    expect(run(ready, { type: 'PARAMS_CHANGED', params: { cycleDurationMs: 0 } })).toBe(ready)
    expect(() => createEmdrSession({ consentAccepted: true, params: { ...params, passesPerSet: 0 } })).toThrow(RangeError)
  })

  it.each([
    ['USER_STOP_SET', 'user'], ['SYSTEM_INTERRUPTED', 'system'],
  ] as const)('%s ends it for good and nothing but START_SET begins another', (type, endedBy) => {
    const stopped = run(active, { type, passesDone: 7 })
    expect(stopped).toMatchObject({ phase: 'between_sets', frozenParams: null, sets: [{ passesDone: 7, endedBy }] })
    for (const event of everyEvent) {
      if (event.type !== 'START_SET') expect(reduceEmdrSession(stopped, event).phase, event.type).not.toBe('active_set')
    }
    expect(run(stopped, START)).toMatchObject({ phase: 'active_set', sets: [{ passesDone: 7 }] })
  })

  it('completion waits for a manual continue', () => {
    expect(rested.phase).toBe('between_sets')
    expect(run(rested, DONE)).toBe(rested)
  })

  it('stops even with a broken pass count, and never reports more than planned', () => {
    const passes = (passesDone: number) => run(active, { type: 'USER_STOP_SET', passesDone }).sets[0].passesDone
    expect([NaN, -2, 3.9, 24, 99].map(passes)).toEqual([0, 0, 3, 24, 24])
  })

  it('can be left for grounding or for good at any moment', () => {
    expect(run(active, { type: 'GO_TO_GROUNDING', passesDone: 5 })).toMatchObject({
      phase: 'grounding', frozenParams: null, sets: [{ passesDone: 5, endedBy: 'user' }],
    })
    expect(run(active, { type: 'EXIT', passesDone: 5 })).toMatchObject({
      phase: 'complete', frozenParams: null, sets: [{ passesDone: 5, endedBy: 'user' }],
    })
  })
})

describe('isWorsening', () => {
  it.each([
    [4, 6, null, true], [4, 5, null, false], [0, 2, 0, true], [6, 4, null, false],
    [null, 10, null, false], [4, null, null, false], [undefined, undefined, undefined, false],
    [null, null, -2, true], [null, null, -1, false], [5, 5, -3, true], [8, 2, -2, true], [4, 6, 3, true],
  ])('before %s, after %s, change %s: %s', (beforeDistress, afterDistress, change, expected) => {
    expect(isWorsening(beforeDistress, afterDistress, change)).toBe(expected)
  })
})

describe('worsening', () => {
  it('blocks a new set and suggests grounding', () => {
    for (const answer of [between(6), between(undefined, -2)]) {
      const worse = run(rested, answer)
      expect(worse).toMatchObject({ phase: 'between_sets', worsening: true })
      expect(canStartSet(worse)).toBe(false)
      expect(suggestsGrounding(worse)).toBe(true)
      expect(run(worse, START)).toBe(worse)
      expect(run(worse, GROUND, GROUNDED).phase).toBe('post_check')
    }
    expect(suggestsGrounding(rested)).toBe(false)
  })

  it('is not undone by a better answer', () => {
    const worse = run(rested, between(9), between(2, 3))
    expect(worse).toMatchObject({ afterDistress: 2, change: 3, worsening: true })
    expect(canStartSet(worse)).toBe(false)
  })

  it('in the final check leads to grounding once, then the session ends', () => {
    const grounding = run(states.post_check, after(8, -3))
    expect(grounding).toMatchObject({ phase: 'grounding', worsening: true, afterDistress: 8 })
    expect(run(grounding, GROUNDED).phase).toBe('complete')
    expect(run(rested, GROUND, GROUNDED, after(8, -3))).toMatchObject({ phase: 'complete', worsening: true })
  })

  it('ignores answers outside the scales', () => {
    for (const answer of [between(11), between(-1), between(4.5), between(NaN), between(4, 4), between(4, -4)]) {
      expect(run(rested, answer)).toBe(rested)
    }
    expect(run(start(), before(11)).phase).toBe('pre_check')
    expect(run(states.post_check, after(11))).toBe(states.post_check)
  })
})

describe('any order of events', () => {
  it('an event out of place returns the same object, and nothing is mutated', () => {
    for (const state of Object.values(states)) {
      const snapshot = structuredClone(state)
      for (const event of everyEvent) reduceEmdrSession(state, event)
      expect(state).toEqual(snapshot)
    }
    for (const event of everyEvent) expect(reduceEmdrSession(states.complete, event)).toBe(states.complete)
  })

  it('keeps the invariants over 20 000 random steps', () => {
    let seed = 20261222
    const random = (n: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return Math.floor(seed / 2 ** 32 * n)
    }
    let startedSets = 0
    let state = start(false)
    for (let step = 0; step < 20_000; step++) {
      const event = everyEvent[random(everyEvent.length)]
      const next = reduceEmdrSession(state, event)
      if (next.phase === 'active_set' && state.phase !== 'active_set') {
        startedSets++
        expect(event.type).toBe('START_SET')
        expect(state.worsening).toBe(false)
      }
      if (next.phase === 'active_set') expect(next.consentAccepted).toBe(true)
      expect(next.frozenParams !== null).toBe(next.phase === 'active_set')
      expect(next.sets.length - state.sets.length).toBe(state.phase === 'active_set' && next.phase !== 'active_set' ? 1 : 0)
      state = next.phase === 'complete' ? start(random(2) === 1) : next
    }
    expect(startedSets).toBeGreaterThan(100)
  })
})
