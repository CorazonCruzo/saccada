import { SchemaError, minimizeExport, validateExport } from './schema.mjs'

/**
 * Turns a file from the app into what would be sent. Runs in the browser, before
 * anything leaves it. Throws a SchemaError if the file is not an export of the app.
 */
export function prepareExport(file, { cutNotes = false } = {}) {
  if (file === null || typeof file !== 'object' || !Array.isArray(file.records)) throw new SchemaError('file', 'not an export')
  // The history of the other practices is for the person only. The research does not need it.
  const { history, ...rest } = file
  const noteCount = file.records.filter(record => record !== null && typeof record === 'object' && 'note' in record).length
  const summary = { noteCount, hasHistory: history !== undefined }
  if (noteCount && !cutNotes) return { ...summary, payload: null }

  const clean = structuredClone(rest)
  for (const record of noteCount ? clean.records : []) delete record?.note
  if (clean.includeNotes === true) clean.includeNotes = false
  validateExport(clean)
  return { ...summary, payload: minimizeExport(clean) }
}

/** Every value with its full path, empty lists included, so that nothing is sent unseen. */
export function listFields(value, path = '') {
  if (value === null || typeof value !== 'object') return [[path, String(value)]]
  const entries = Object.entries(value)
  if (!entries.length) return [[path, Array.isArray(value) ? '[ ]' : '{ }']]
  return entries.flatMap(([key, item]) => listFields(item, Array.isArray(value) ? `${path}[${key}]` : path ? `${path}.${key}` : key))
}

/** "sets[0].screenPx[1]" is explained by "screenPx". */
export function describeField(path) {
  return FIELD_LABELS[path.replace(/(?:\[\d+\])+$/, '').split('.').at(-1)]
}

export const FIELD_LABELS = {
  exportSchemaVersion: ['версия формата файла', 'version of the file format'],
  exportedAt: ['когда создан файл, до часа', 'when the file was made, to the hour'],
  count: ['сколько записей', 'number of records'],
  includeNotes: ['есть ли личные заметки: всегда нет', 'personal notes inside: always no'],
  schemaVersion: ['версия формата записи', 'version of the record format'],
  id: ['случайный номер записи, хранится только его хеш', 'random number of the record, only its hash is stored'],
  consentVersion: ['версия соглашения в приложении', 'version of the agreement in the app'],
  version: ['версия приложения', 'version of the app'],
  commit: ['сборка приложения', 'build of the app'],
  platform: ['сайт или Android', 'web or Android'],
  engine: ['браузер и его версия, без модели устройства', 'browser and its version, without the device model'],
  startedAt: ['начало практики, до часа', 'start of the practice, to the hour'],
  tzOffsetMin: ['часовой пояс, минуты от UTC', 'time zone, minutes from UTC'],
  status: ['чем закончилась практика', 'how the practice ended'],
  stopReason: ['почему остановлена', 'why it was stopped'],
  patternId: ['вид практики', 'kind of practice'],
  trajectory: ['направление движения', 'direction of the movement'],
  passesPerSet: ['проходов в сете', 'passes in a set'],
  cycleDurationMs: ['длина прохода, мс', 'length of a pass, ms'],
  amplitude: ['размах, доля экрана', 'swing, share of the screen'],
  visualScale: ['размер точки', 'size of the dot'],
  soundEnabled: ['включён ли звук', 'sound on'],
  hapticEnabled: ['включена ли вибрация', 'vibration on'],
  audioFrequencyHz: ['высота звука, Гц', 'pitch of the sound, Hz'],
  backgroundId: ['фон', 'background'],
  configHash: ['отпечаток настроек, чтобы сравнивать одинаковые', 'fingerprint of the settings, to group equal ones'],
  sets: ['сеты', 'sets'],
  passesDone: ['сделано проходов', 'passes done'],
  endedBy: ['кто закончил сет', 'what ended the set'],
  amplitudePx: ['размах в пикселях', 'swing in pixels'],
  screenPx: ['ширина и высота окна', 'width and height of the window'],
  frameP95Ms: ['плавность: 95 % кадров быстрее, мс', 'smoothness: 95 % of frames were faster, ms'],
  framesOver33MsRatio: ['доля медленных кадров', 'share of slow frames'],
  frameGapCount: ['долгие замирания', 'long freezes'],
  checks: ['отметки о самочувствии', 'check-ins'],
  moment: ['отметка до, после или позже', 'check-in before, after or later'],
  delay: ['через сколько', 'how much later'],
  dueAt: ['на когда назначена, до часа', 'when it was due, to the hour'],
  answeredAt: ['когда ответили, до часа', 'when it was answered, to the hour'],
  outcome: ['был ли ответ', 'whether it was answered'],
  distress: ['беспокойство, 0–10', 'distress, 0–10'],
  change: ['перемена с начала, −3…+3', 'change since the start, −3…+3'],
  effects: ['что ещё заметили', 'what else was noticed'],
  kind: ['что заметили', 'what was noticed'],
  severity: ['насколько сильно, 1–3', 'how strong, 1–3'],
}
