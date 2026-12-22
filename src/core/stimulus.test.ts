import { describe, expect, it } from 'vitest'
import { createEdgeDetectorState, evaluateStimulus, panForX, setDurationMs, stepEdgeDetector, type EdgeSide } from './stimulus'
import type { StimulusTrajectory } from './types'

const params = {
  trajectory: 'horizontal' as StimulusTrajectory, passesPerSet: 24, cycleDurationMs: 1400, amplitude: 0.75, visualScale: 1,
}

/** Deterministic noise for irregular frame times. */
function lcg(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
}

function edgesOfSet(set: typeof params, nextDelta: () => number): EdgeSide[] {
  let state = createEdgeDetectorState(set.trajectory)
  const edges: EdgeSide[] = []
  for (let elapsed = 0; ; elapsed += nextDelta()) {
    const sample = evaluateStimulus(elapsed, set)
    const step = stepEdgeDetector(state, sample)
    state = step.state
    edges.push(...step.edges)
    if (sample.isComplete) return edges
  }
}

describe('evaluateStimulus', () => {
  it('goes centre, right, centre, left, centre within one pass', () => {
    const x = (part: number) => evaluateStimulus(1400 * part, params).xNorm
    expect(x(0)).toBe(0)
    expect(x(0.25)).toBeCloseTo(0.75, 10)
    expect(x(0.5)).toBeCloseTo(0, 10)
    expect(x(0.75)).toBeCloseTo(-0.75, 10)
    expect(x(1)).toBeCloseTo(0, 10)
  })

  it('counts a pass only when the dot is back at the centre', () => {
    expect(evaluateStimulus(1399, params)).toMatchObject({ passIndex: 0, completedPasses: 0, isComplete: false })
    expect(evaluateStimulus(1400, params)).toMatchObject({ passIndex: 1, completedPasses: 1, phaseInCycle: 0, isComplete: false })
    expect(evaluateStimulus(1400 * 23.5, params)).toMatchObject({ passIndex: 23, completedPasses: 23, phaseInCycle: 0.5, isComplete: false })
  })

  it('completes after exactly N passes and stays at rest in the centre', () => {
    const end = setDurationMs(params)
    expect(end).toBe(33_600)
    const rest = {
      xNorm: 0, yNorm: 0, pan: 0, passIndex: 23, completedPasses: 24, isComplete: true, phaseInCycle: 1,
    }
    expect(evaluateStimulus(end - 1, params).isComplete).toBe(false)
    for (const elapsed of [end, end + 1, end * 10, Infinity]) expect(evaluateStimulus(elapsed, params)).toEqual(rest)
  })

  it('stays at the start for a time that has not begun', () => {
    for (const elapsed of [0, -1, NaN]) {
      expect(evaluateStimulus(elapsed, params)).toEqual({
        xNorm: 0, yNorm: 0, pan: 0, passIndex: 0, completedPasses: 0, isComplete: false, phaseInCycle: 0,
      })
    }
  })

  it('moves along the axis of the trajectory', () => {
    const quarter = (trajectory: StimulusTrajectory) => evaluateStimulus(350, { ...params, trajectory })
    expect(quarter('horizontal')).toMatchObject({ yNorm: 0 })
    const diagonal = quarter('diagonal')
    expect(diagonal.xNorm).toBeCloseTo(0.75, 10)
    expect(diagonal.yNorm).toBe(-diagonal.xNorm)
    const vertical = quarter('vertical')
    expect(vertical).toMatchObject({ xNorm: 0, pan: 0 })
    expect(vertical.yNorm).toBeCloseTo(0.75, 10)
  })

  it('derives the pan from the same x with one curve', () => {
    for (const trajectory of ['horizontal', 'diagonal', 'vertical'] as const) {
      for (let elapsed = 0; elapsed < 1400; elapsed += 7) {
        const { xNorm, pan } = evaluateStimulus(elapsed, { ...params, trajectory })
        expect(pan).toBe(panForX(xNorm))
      }
    }
    expect([-2, -1, -0.5, 0, 0.5, 1, 2].map(panForX)).toEqual([-1, -1, -0.5, 0, 0.5, 1, 1])
  })

  it('fits a large scale into the area without holding the dot at the edge', () => {
    const wide = { ...params, visualScale: 3 }
    const xs = Array.from({ length: 1400 }, (_, ms) => evaluateStimulus(ms, wide).xNorm)
    expect(Math.max(...xs)).toBeCloseTo(1, 5)
    expect(xs.filter(x => x > 0.9999).length).toBeLessThan(10)
    expect(evaluateStimulus(350, { ...params, visualScale: 0.4 }).xNorm).toBeCloseTo(0.3, 10)
  })

  it.each([
    { cycleDurationMs: 0 }, { cycleDurationMs: NaN }, { passesPerSet: 0 }, { passesPerSet: 2.5 }, { passesPerSet: Infinity },
    { amplitude: -0.1 }, { amplitude: 1.1 }, { visualScale: 0 }, { trajectory: 'circular' as StimulusTrajectory },
  ])('rejects %j', change => {
    expect(() => evaluateStimulus(0, { ...params, ...change })).toThrow(RangeError)
  })
})

describe('stepEdgeDetector', () => {
  const pairs = (n: number, first: EdgeSide, second: EdgeSide) => Array.from({ length: n }, () => [first, second]).flat()

  it.each([8.33, 16.67, 33.3, 100, 240, 1000, 5000])('gives exactly N pairs at %d ms per frame', delta => {
    for (const passesPerSet of [1, 2, 24, 40]) {
      expect(edgesOfSet({ ...params, passesPerSet }, () => delta)).toEqual(pairs(passesPerSet, 'right', 'left'))
    }
  })

  it('gives exactly N pairs with irregular frames, odd cycles and any amplitude', () => {
    const random = lcg(7)
    for (let run = 0; run < 200; run++) {
      const set = {
        ...params, passesPerSet: 1 + Math.floor(random() * 40), cycleDurationMs: 300 + random() * 4000, amplitude: random(),
      }
      expect(edgesOfSet(set, () => 1 + random() * 400)).toEqual(pairs(set.passesPerSet, 'right', 'left'))
    }
  })

  it('names the sides after the trajectory', () => {
    expect(edgesOfSet({ ...params, passesPerSet: 2, trajectory: 'diagonal' }, () => 16)).toEqual(pairs(2, 'right', 'left'))
    expect(edgesOfSet({ ...params, passesPerSet: 2, trajectory: 'vertical' }, () => 16)).toEqual(pairs(2, 'bottom', 'top'))
  })

  it('fires at the turn itself, on the side where the dot is', () => {
    const at = (elapsed: number) => evaluateStimulus(elapsed, params)
    let state = createEdgeDetectorState('horizontal')
    expect(stepEdgeDetector(state, at(349)).edges).toEqual([])
    const right = stepEdgeDetector(state, at(350))
    expect(right.edges).toEqual(['right'])
    expect(at(350).xNorm).toBeGreaterThan(0)
    state = right.state
    expect(stepEdgeDetector(state, at(1049)).edges).toEqual([])
    expect(stepEdgeDetector(state, at(1050)).edges).toEqual(['left'])
    expect(at(1050).xNorm).toBeLessThan(0)
  })

  it('is pure: repeats, steps back and broken samples change nothing', () => {
    const start = createEdgeDetectorState('horizontal')
    const { state } = stepEdgeDetector(start, evaluateStimulus(400, params))
    expect(start.edgesPassed).toBe(0)
    for (const elapsed of [400, 500, 10]) {
      expect(stepEdgeDetector(state, evaluateStimulus(elapsed, params))).toEqual({ state, edges: [] })
    }
    expect(stepEdgeDetector(state, { passIndex: 0, phaseInCycle: NaN })).toEqual({ state, edges: [] })
  })
})
