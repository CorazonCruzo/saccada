import type { StimulusTrajectory } from './types'
import { assertValidMotion, type MotionParams } from './validation'

/**
 * Position, pan and edges all come from the elapsed time of the set, never from
 * the previous frame. Dropped frames cannot shift the sound or lose a pass.
 */
export interface StimulusSample {
  /** -1 (left) to 1 (right) of the available area. */
  xNorm: number
  /** -1 (top) to 1 (bottom), as on a canvas. */
  yNorm: number
  /** Stereo position, -1 to 1. */
  pan: number
  /** Current pass, from 0. Stays on the last one when the set is complete. */
  passIndex: number
  completedPasses: number
  isComplete: boolean
  /** Position inside the current pass, 0..1. Equals 1 only when the set is complete. */
  phaseInCycle: number
}

/** The only pan curve. Sound follows the dot linearly. */
export function panForX(xNorm: number): number {
  return Math.min(1, Math.max(-1, xNorm))
}

export function setDurationMs(params: Pick<MotionParams, 'passesPerSet' | 'cycleDurationMs'>): number {
  return params.passesPerSet * params.cycleDurationMs
}

/**
 * A pass starts at the centre, goes right (or down), then left (or up), and
 * returns to the centre. The set therefore starts and ends without a jump.
 */
export function evaluateStimulus(elapsedMs: number, params: MotionParams): StimulusSample {
  assertValidMotion(params)
  const { trajectory, passesPerSet, cycleDurationMs } = params
  const progress = elapsedMs > 0 ? Math.min(passesPerSet, elapsedMs / cycleDurationMs) : 0
  const isComplete = progress === passesPerSet
  const completedPasses = Math.floor(progress)
  const passIndex = Math.min(completedPasses, passesPerSet - 1)
  const phaseInCycle = progress - passIndex

  // Limit the whole swing. Limiting single samples would hold the dot at the edge.
  const reach = Math.min(1, params.amplitude * params.visualScale)
  const swing = isComplete ? 0 : Math.sin(phaseInCycle * Math.PI * 2) * reach
  const xNorm = trajectory === 'vertical' ? 0 : swing
  // The diagonal runs from the bottom left to the top right.
  const yNorm = trajectory === 'vertical' ? swing : trajectory === 'diagonal' ? 0 - swing : 0

  return { xNorm, yNorm, pan: panForX(xNorm), passIndex, completedPasses, isComplete, phaseInCycle }
}

export type EdgeSide = 'left' | 'right' | 'top' | 'bottom'

export interface EdgeDetectorState {
  /** Sides in the order they are reached within a pass. */
  readonly sides: readonly [EdgeSide, EdgeSide]
  readonly edgesPassed: number
}

export interface EdgeStep {
  state: EdgeDetectorState
  /** Edges reached since the previous sample, oldest first. Usually none. */
  edges: EdgeSide[]
}

export function createEdgeDetectorState(trajectory: StimulusTrajectory): EdgeDetectorState {
  return { sides: trajectory === 'vertical' ? ['bottom', 'top'] : ['right', 'left'], edgesPassed: 0 }
}

/**
 * Edges sit at 1/4 and 3/4 of a pass. Counting them by time gives exactly N
 * pairs for N passes at any frame rate and any amplitude. After a long gap
 * several edges arrive at once; one pulse is enough for them.
 */
export function stepEdgeDetector(
  prevState: EdgeDetectorState,
  sample: Pick<StimulusSample, 'passIndex' | 'phaseInCycle'>,
): EdgeStep {
  const edgesPassed = Math.floor((sample.passIndex + sample.phaseInCycle) * 2 + 0.5)
  const edges: EdgeSide[] = []
  if (!(edgesPassed > prevState.edgesPassed)) return { state: prevState, edges }
  for (let edge = prevState.edgesPassed; edge < edgesPassed; edge++) edges.push(prevState.sides[edge % 2 ? 1 : 0])
  return { state: { sides: prevState.sides, edgesPassed }, edges }
}
