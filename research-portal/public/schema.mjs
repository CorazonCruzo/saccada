/**
 * What the portal accepts and what it keeps. The browser and the server run
 * this same file, so the table on the page shows exactly what is stored.
 *
 * The format is `exportLabRecordsJson` from the app (src/core/exportJson.ts).
 * server.test.mjs compares both, because nothing here is imported from the app.
 */

export const RESEARCH_CONSENT_VERSION = '2026-12-r1'
export const MAX_BODY_BYTES = 1024 * 1024

export const LAB_EFFECT_KINDS = [
  'anxiety', 'memories', 'dizziness', 'nausea', 'headache', 'eye_strain', 'unreality', 'other',
]

/** `path` names the field and never its value: errors must not repeat what a person wrote. */
export class SchemaError extends Error {
  constructor(path, reason) {
    super(`${path}: ${reason}`)
    this.path = path
    this.reason = reason
  }
}

function fail(path, reason = 'invalid value') {
  throw new SchemaError(path.slice(0, 120) || 'file', reason)
}

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/

const check = test => (value, path) => { if (!test(value)) fail(path) }
const exactly = expected => check(value => value === expected)
const oneOf = (...values) => check(value => values.includes(value))
const flag = check(value => typeof value === 'boolean')
const number = (min, max) => check(value => Number.isFinite(value) && value >= min && value <= max)
const integer = (min, max) => check(value => Number.isInteger(value) && value >= min && value <= max)
const text = pattern => check(value => typeof value === 'string' && pattern.test(value))
const time = check(value => typeof value === 'string' && value.length <= 40 && ISO_TIMESTAMP.test(value) && Number.isFinite(Date.parse(value)))

/** Every key has to be known. This is what keeps notes and free text out. */
const object = (required, optional = {}) => (value, path) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(path)
  const at = key => path ? `${path}.${key}` : key
  for (const key of Object.keys(value)) {
    if (key === 'note') fail(at(key), 'personal notes are not accepted')
    if (!Object.hasOwn(required, key) && !Object.hasOwn(optional, key)) fail(at(key), 'unknown field')
  }
  for (const key of Object.keys(required)) {
    if (!Object.hasOwn(value, key)) fail(at(key), 'missing')
    required[key](value[key], at(key))
  }
  for (const key of Object.keys(optional)) {
    if (Object.hasOwn(value, key)) optional[key](value[key], at(key))
  }
}

const list = (item, min, max) => (value, path) => {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(path)
  value.forEach((entry, index) => item(entry, `${path}[${index}]`))
}

const params = object({
  patternId: text(/^[a-z0-9_-]{1,40}$/),
  trajectory: oneOf('horizontal', 'diagonal', 'vertical'),
  passesPerSet: integer(1, 1000),
  cycleDurationMs: number(100, 60_000),
  amplitude: number(0, 1),
  visualScale: number(0.01, 10),
  soundEnabled: flag,
  hapticEnabled: flag,
  audioFrequencyHz: number(0, 20_000),
  backgroundId: text(/^[a-z0-9_-]{1,40}$/),
})

const set = object({
  passesDone: integer(0, 1000),
  endedBy: oneOf('done', 'user', 'system'),
  amplitudePx: number(0, 20_000),
  screenPx: list(number(0, 20_000), 2, 2),
  frameP95Ms: number(0, 10_000),
  framesOver33MsRatio: number(0, 1),
}, {
  frameGapCount: integer(0, 1_000_000),
  params,
})

const checkFields = object({
  moment: oneOf('before', 'after', 'later'),
  dueAt: time,
  outcome: oneOf('pending', 'answered', 'skipped', 'missed'),
}, {
  delay: oneOf('1h', 'next_day'),
  answeredAt: time,
  distress: integer(0, 10),
  change: integer(-3, 3),
  effects: list(object({ kind: oneOf(...LAB_EFFECT_KINDS), severity: integer(1, 3) }), 0, LAB_EFFECT_KINDS.length),
})

function selfCheck(value, path) {
  checkFields(value, path)
  const { moment, delay, outcome, answeredAt, distress, change, effects } = value
  if ((moment === 'later') !== (delay !== undefined)) fail(`${path}.delay`)
  if ((outcome === 'answered') !== (answeredAt !== undefined)) fail(`${path}.answeredAt`)
  if (outcome !== 'answered' && (distress ?? change ?? effects) !== undefined) fail(`${path}.outcome`)
  if (moment === 'before' && change !== undefined) fail(`${path}.change`)
}

const recordFields = object({
  schemaVersion: exactly(1),
  id: text(/^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/),
  consentVersion: text(/^\d{4}-\d{2}-v\d{1,3}$/),
  app: object({
    version: text(/^\d{1,4}\.\d{1,4}\.\d{1,4}(?:-(?:alpha|beta|rc)(?:\.\d{1,3})?)?$/),
    commit: text(/^(?:dev|[0-9a-f]{7,40})$/),
    platform: oneOf('web', 'android'),
    // Not trusted and not kept: see shortEngine().
    engine: check(value => typeof value === 'string' && value.length <= 140),
  }),
  startedAt: time,
  tzOffsetMin: integer(-840, 840),
  status: oneOf('started', 'completed', 'stopped', 'interrupted'),
  planned: params,
  configHash: text(/^[0-9a-f]{16}$/),
  sets: list(set, 0, 200),
  checks: list(selfCheck, 0, 10),
}, {
  stopReason: oneOf('enough', 'worse', 'discomfort', 'distracted', 'technical'),
})

function record(value, path) {
  recordFields(value, path)
  if (value.stopReason !== undefined && value.status !== 'stopped' && value.status !== 'interrupted') fail(`${path}.stopReason`)
}

const file = object({
  exportSchemaVersion: exactly(1),
  exportedAt: time,
  count: integer(1, 10_000),
  includeNotes: exactly(false),
  records: list(record, 1, 10_000),
})

/** Throws a SchemaError at the first field that is unknown, missing or out of range. */
export function validateExport(value) {
  file(value, '')
  if (value.count !== value.records.length) fail('count')
}

const ENGINES = [
  ['Edge', /\bEdg(?:e|A|iOS)?[/ ](\d{1,3})/],
  ['Opera', /\b(?:OPR|Opera)[/ ](\d{1,3})/],
  ['Firefox', /\b(?:Firefox|FxiOS)[/ ](\d{1,3})/],
  ['WebView', /(?:; wv\).*\bChrome\/|^WebView )(\d{1,3})/],
  ['Chrome', /\b(?:Chrome|CriOS)[/ ](\d{1,3})/],
  ['Safari', /(?:\bVersion\/|^Safari )(\d{1,3})/],
]

/** The full string names the model of the phone. The family and the version are enough. */
export function shortEngine(engine) {
  for (const [name, pattern] of ENGINES) {
    const match = pattern.exec(engine)
    if (match) return `${name} ${match[1]}`
  }
  return 'other'
}

/** 10:23:45+03:00 becomes 10:00:00+03:00. */
const toHour = iso => iso.replace(/T(\d{2}):.*?(Z|[+-]\d{2}:\d{2})$/, 'T$1:00:00$2')

/** Leaves out what could point at a person and does not help the research. Changes nothing the second time. */
export function minimizeExport(data) {
  return {
    ...data,
    exportedAt: toHour(data.exportedAt),
    records: data.records.map(item => ({
      ...item,
      app: { ...item.app, engine: shortEngine(item.app.engine) },
      startedAt: toHour(item.startedAt),
      checks: item.checks.map(entry => ({
        ...entry,
        dueAt: toHour(entry.dueAt),
        ...(entry.answeredAt && { answeredAt: toHour(entry.answeredAt) }),
      })),
    })),
  }
}
