export type TrajectoryType = 'horizontal' | 'vertical' | 'circular' | 'diagonal' | 'figure8' | 'fixation'
export type EasingType = 'linear' | 'sine' | 'ease-in-out'
export type AudioMode = 'bilateral' | 'binaural' | 'drone' | 'rhythmic'
export type BilateralTimbre = 'tone' | 'bowl' | 'silk'
export type VisualType = 'bindu' | 'flame'
export type PatternCategory = 'drishti' | 'emdr' | 'sleep'
export type BinduColorToken = 'saffron' | 'teal' | 'lotus' | 'indigo'

export type PracticeScene = 'dial' | 'silk'
export type BackgroundPatternId = PracticeScene | 'zen' | 'aura' | 'ripples' | 'fibonacci' | 'seed-of-life' | 'mandala' | 'flower-of-life' | 'metatrons-cube' | 'penrose' | 'moire' | 'standing-wave' | 'perlin-flow' | 'chladni' | 'spiral-moire'
export type BackgroundRotation = 'none' | 'cw' | 'ccw'

export const allBackgroundPatterns: BackgroundPatternId[] = [
  'dial', 'silk', 'zen', 'aura', 'ripples', 'fibonacci', 'seed-of-life', 'mandala', 'flower-of-life', 'metatrons-cube', 'penrose', 'moire', 'standing-wave', 'perlin-flow', 'chladni', 'spiral-moire',
]

/** Backgrounds where rotation visually matters */
export const rotatableBackgrounds = new Set<BackgroundPatternId>([
  'fibonacci', 'seed-of-life', 'mandala', 'flower-of-life', 'metatrons-cube', 'penrose',
])

export function isPracticeScene(id?: BackgroundPatternId): id is PracticeScene {
  return id === 'dial' || id === 'silk'
}

export function canRotateBackground(id: BackgroundPatternId, trajectory: TrajectoryType) {
  return isPracticeScene(id)
    ? trajectory === 'fixation' || trajectory === 'circular'
    : rotatableBackgrounds.has(id)
}

export interface Phase {
  type: 'movement' | 'fixation' | 'eyes-closed'
  duration: number
  instruction?: string
}

export interface AudioConfig {
  mode: AudioMode
  frequency: number
  waveform: OscillatorType
  /** Strengths of the second harmonic and up, relative to the fundamental. */
  overtones?: number[]
  binauralDelta?: number
  rhythmBPM?: number
  droneIntervals?: number[]
  /** Independently swelling partials, in the order given by droneIntervals. */
  droneLevels?: number[]
  /** Hz offset for a pair of bilateral oscillators. */
  bilateralDetune?: number
  /** Timbre synthesis flavor for bilateral mode: warm tone, crystal bowl edge chime, or warm silk noise. */
  bilateralTimbre?: BilateralTimbre
  /** Pitch rise in Hz when the target reaches the top of the screen. */
  pitchBendRange?: number
  /** ms interval between singing bowl strikes on drone. Sama: 35000 */
  singingBowlInterval?: number
  /** Gain (0-1) for pink noise layer mixed into drone. Nimilita: 0.03 */
  pinkNoise?: number
  /** Optional pitch modulation in Hz. */
  pitchLFO?: number
  /** Hz for added sub-bass oscillator on rhythmic. Avalokita: 65 */
  subBass?: number
}

export interface TrajectoryParams {
  amplitude: number
  easing: EasingType
  bias?: 'up' | 'down'
}

export type SessionType = 'calming' | 'activating' | 'focusing' | 'processing'
export type EvidenceLevel = 'researched' | 'preliminary' | 'hypothesis'

export interface PatternConfig {
  id: string
  name: string
  nameSanskrit: string
  nameDevanagari: string
  description: string
  category: PatternCategory
  binduColor: BinduColorToken
  sessionType: SessionType
  evidenceLevel: EvidenceLevel

  trajectory: TrajectoryType
  trajectoryParams: TrajectoryParams
  visual: VisualType

  cycleDuration: number | null
  defaultSessionDuration: number
  /** Recommended minimum effective duration in ms */
  recommendedDuration: number
  phases: Phase[]

  audioConfig: AudioConfig

  origins: string
  benefits: string[]
  requiresHeadphones: boolean
  instruction: string
  effect: string

  /** Geometry behind the live hero when using the Saccada artwork in-session. */
  thumbnailBackground?: BackgroundPatternId
  defaultBackground: BackgroundPatternId
  defaultBackgroundRotation: BackgroundRotation
}
