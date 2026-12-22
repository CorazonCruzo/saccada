export { LAB_EFFECT_KINDS } from './types'
export type {
  ConsentAcceptance, LabApp, LabCheck, LabCheckMoment, LabCheckOutcome, LabEffect, LabEffectKind, LabRecord,
  LabStatus, LabStopReason, LaterCheckDelay, SetEnding, SetMetrics, StimulusParams, StimulusTrajectory,
} from './types'
export { FRAME_GAP_MS, SLOW_FRAME_MS, createFrameStats, recordFrameDelta, summarizeFrameStats } from './clock'
export type { FrameStats, FrameSummary } from './clock'
export { createEdgeDetectorState, evaluateStimulus, panForX, setDurationMs, stepEdgeDetector } from './stimulus'
export type { EdgeDetectorState, EdgeSide, EdgeStep, StimulusSample } from './stimulus'
export { canStartSet, createEmdrSession, isWorsening, reduceEmdrSession, suggestsGrounding } from './emdrMachine'
export type { CheckAnswers, EmdrEvent, EmdrPhase, EmdrSessionState, EmdrSetOutcome } from './emdrMachine'
export { CURRENT_CONSENT_VERSION, createConsentAcceptance, needsConsent } from './consent'
export {
  appendSetMetrics, computeConfigHash, createStartedLabRecord, finalizeLabRecord, scheduleLaterCheck, upsertCheck,
} from './labRecord'
export type { NewLabRecord } from './labRecord'
export { recoverInterruptedRecords } from './recovery'
export type { RecoveryResult } from './recovery'
export { exportLabRecordsJson } from './exportJson'
export type { LabExport, LabExportOptions } from './exportJson'
