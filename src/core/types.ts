/** Data shared by the stimulus, the session machine and the lab notes. Plain JSON, no behaviour. */

export type StimulusTrajectory = 'horizontal' | 'diagonal' | 'vertical'

export interface StimulusParams {
  patternId: string
  trajectory: StimulusTrajectory
  /** One pass goes to both sides and back to the centre. */
  passesPerSet: number
  cycleDurationMs: number
  /** Share of the available half-width (or half-height), 0..1. */
  amplitude: number
  /** Multiplies the amplitude. The result never exceeds the available area. */
  visualScale: number
  soundEnabled: boolean
  hapticEnabled: boolean
  audioFrequencyHz: number
  backgroundId: string
}

export type SetEnding = 'done' | 'user' | 'system'

/** What was actually shown during one set. */
export interface SetMetrics {
  passesDone: number
  endedBy: SetEnding
  amplitudePx: number
  /** Width and height in CSS pixels. */
  screenPx: [number, number]
  frameP95Ms: number
  framesOver33MsRatio: number
  /** Gaps over 250 ms. They are left out of the two numbers above (see clock.ts). */
  frameGapCount?: number
  /** Only when the set ran with other parameters than `LabRecord.planned`. */
  params?: StimulusParams
}

/** A closed list: free text here would slip past the note filter on export. */
export const LAB_EFFECT_KINDS = [
  'anxiety', 'memories', 'dizziness', 'nausea', 'headache', 'eye_strain', 'unreality', 'other',
] as const

export type LabEffectKind = typeof LAB_EFFECT_KINDS[number]

export interface LabEffect {
  kind: LabEffectKind
  severity: 1 | 2 | 3
}

export type LabCheckMoment = 'before' | 'after' | 'later'
export type LaterCheckDelay = '1h' | 'next_day'
export type LabCheckOutcome = 'pending' | 'answered' | 'skipped' | 'missed'

export interface LabCheck {
  moment: LabCheckMoment
  /** Set for `later` checks and only for them. */
  delay?: LaterCheckDelay
  /** ISO 8601 with a time zone, like every timestamp here. */
  dueAt: string
  answeredAt?: string
  outcome: LabCheckOutcome
  /** 0 (none) to 10 (worst). */
  distress?: number
  /** Compared with the start: -3 (much worse) to 3 (much better). Never asked before the practice. */
  change?: number
  effects?: LabEffect[]
}

export interface LabApp {
  version: string
  commit: string
  platform: 'web' | 'android'
  /** Browser or WebView engine with its version. */
  engine: string
}

export type LabStatus = 'started' | 'completed' | 'stopped' | 'interrupted'
export type LabStopReason = 'enough' | 'worse' | 'discomfort' | 'distracted' | 'technical'

export interface LabRecord {
  schemaVersion: 1
  id: string
  consentVersion: string
  app: LabApp
  startedAt: string
  /** Minutes to add to UTC to get local time: 180 for UTC+3. The opposite sign of Date#getTimezoneOffset(). */
  tzOffsetMin: number
  status: LabStatus
  stopReason?: LabStopReason
  planned: StimulusParams
  configHash: string
  sets: SetMetrics[]
  checks: LabCheck[]
  /** Private free text. Left out of the export unless the person asks for it. */
  note?: string
}

export interface ConsentAcceptance {
  version: string
  acceptedAt: string
  age18Confirmed: boolean
}
