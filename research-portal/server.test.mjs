import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, describe, it } from 'node:test'
import { FIELD_LABELS, describeField, listFields, prepareExport } from './public/prepare.mjs'
import { LAB_EFFECT_KINDS, MAX_BODY_BYTES, minimizeExport, shortEngine, validateExport } from './public/schema.mjs'
import { computeStats, createResearchServer, isWorsening } from './server.mjs'

// The app writes imports without an extension; Node wants one. Only the tests read the app.
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier.startsWith('./') && context.parentURL?.includes('/src/core/') ? `${specifier}.ts` : specifier, context),
})
const core = await import('../src/core/index.ts')

const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9 Pro Build/BP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile'
const T0 = '2026-12-20T10:23:45+03:00'
const planned = {
  patternId: 'emdr_set', trajectory: 'horizontal', passesPerSet: 24, cycleDurationMs: 1400, amplitude: 0.75, visualScale: 1,
  soundEnabled: true, hapticEnabled: false, audioFrequencyHz: 396, backgroundId: 'none',
}
const set = { passesDone: 24, endedBy: 'done', amplitudePx: 480, screenPx: [1280, 720], frameP95Ms: 17.1, framesOver33MsRatio: 0.01, frameGapCount: 0 }

/** A record made by the app itself, with every field it can have. */
function labRecord({ before = 4, after = 5, change = 0, frameP95Ms = 17.1 } = {}) {
  let record = core.createStartedLabRecord({
    id: crypto.randomUUID(), consentVersion: core.CURRENT_CONSENT_VERSION, startedAt: T0, tzOffsetMin: 180, planned,
    app: { version: '0.1.0', commit: '979c4d0', platform: 'android', engine: ANDROID },
  })
  const answered = { dueAt: T0, answeredAt: T0, outcome: 'answered' }
  record = core.upsertCheck(record, { moment: 'before', ...answered, distress: before })
  record = core.appendSetMetrics(record, { ...set, frameP95Ms })
  record = core.appendSetMetrics(record, { ...set, frameP95Ms, endedBy: 'user', params: { ...planned, amplitude: 0.5 } })
  record = core.upsertCheck(record, { moment: 'after', ...answered, distress: after, change, effects: [{ kind: 'eye_strain', severity: 1 }] })
  record = core.scheduleLaterCheck(record, 'next_day', '2026-12-21T10:30:00+03:00')
  return { ...core.finalizeLabRecord(record, 'stopped', 'enough'), note: 'личное' }
}

const exported = (records = [labRecord()], includeNotes = false) =>
  JSON.parse(core.exportLabRecordsJson(records, { exportedAt: T0, includeNotes }))

const folder = mkdtempSync(path.join(tmpdir(), 'saccada-portal-'))
let dbPath
let server
let base

async function start() {
  server = createResearchServer({ dbPath, port: 0 })
  await once(server, 'listening')
  base = `http://127.0.0.1:${server.address().port}`
}
async function stop() {
  if (!server?.listening) return
  server.close()
  server.closeAllConnections()
  await once(server, 'close')
}

const post = (body, headers = {}) => fetch(`${base}/api/submissions`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
})
const withdraw = token => fetch(`${base}/api/submissions/${token}`, { method: 'DELETE' })
const stats = async () => (await fetch(`${base}/api/stats`)).json()

async function refused(body, field) {
  const response = await post(body)
  assert.equal(response.status, 400)
  const answer = await response.json()
  if (field) assert.equal(answer.field, field)
  assert.equal((await stats()).submissions, 0)
  return answer
}

let run = 0
beforeEach(async () => {
  await stop()
  dbPath = path.join(folder, `${++run}`, 'research.sqlite')
  await start()
})
after(async () => {
  await stop()
  rmSync(folder, { recursive: true, force: true })
})

describe('the format of the app', () => {
  it('has the same closed list of effects', () => assert.deepEqual(LAB_EFFECT_KINDS, [...core.LAB_EFFECT_KINDS]))

  it('has the same rule of worsening', () => {
    for (const before of [undefined, 0, 4]) {
      for (const now of [undefined, 0, 5, 6, 10]) {
        for (const change of [undefined, -3, -2, -1, 3]) assert.equal(isWorsening(before, now, change), core.isWorsening(before, now, change))
      }
    }
  })
})

describe('POST /api/submissions', () => {
  it('accepts what the app exports', async () => {
    const response = await post(exported([labRecord(), labRecord()]))
    assert.equal(response.status, 201)
    const answer = await response.json()
    assert.deepEqual(Object.keys(answer).sort(), ['acceptedCount', 'submissionId', 'withdrawalToken'])
    assert.equal(answer.acceptedCount, 2)
    assert.match(answer.withdrawalToken, /^[\w-]{43}$/)
  })

  it('refuses a personal note in any record', async () => {
    const data = exported([labRecord(), labRecord()])
    data.records[1].note = 'личное'
    const answer = await refused(data, 'records[1].note')
    assert.match(answer.reason, /personal notes/)
    assert.doesNotMatch(JSON.stringify(answer), /личное/)
    await refused(exported([labRecord()], true), 'includeNotes')
  })

  const change = {
    'exportSchemaVersion': data => { data.exportSchemaVersion = 2 },
    'includeNotes': data => { data.includeNotes = true },
    'history': data => { data.history = [] },
    'count': data => { data.count = 5 },
    'records[0].email': data => { data.records[0].email = 'a@example.org' },
    'records[0].app.model': data => { data.records[0].app.model = 'Pixel' },
    'records[0].planned.comment': data => { data.records[0].planned.comment = 'x' },
    'records[0].sets[0].note': data => { data.records[0].sets[0].note = 'x' },
    'records[0].sets[1].params.x': data => { data.records[0].sets[1].params.x = 1 },
    'records[0].checks[1].effects[0].text': data => { data.records[0].checks[1].effects[0].text = 'x' },
    'records[0].checks[1].effects[0].kind': data => { data.records[0].checks[1].effects[0].kind = 'мысли' },
    'records[0].checks[1].effects[0].severity': data => { data.records[0].checks[1].effects[0].severity = 4 },
    'records[0].checks[0].distress': data => { data.records[0].checks[0].distress = 11 },
    'records[0].checks[1].change': data => { data.records[0].checks[1].change = -4 },
    'records[0].checks[0].change': data => { data.records[0].checks[0].change = 1 },
    'records[0].checks[2].delay': data => { delete data.records[0].checks[2].delay },
    'records[0].checks[2].outcome': data => { data.records[0].checks[2].distress = 3 },
    'records[0].id': data => { data.records[0].id = 'Анна, Москва' },
    'records[0].consentVersion': data => { data.records[0].consentVersion = 'free text' },
    'records[0].planned.patternId': data => { data.records[0].planned.patternId = 'free text' },
    'records[0].startedAt': data => { data.records[0].startedAt = 'yesterday' },
    'records[0].stopReason': data => { data.records[0].status = 'completed' },
    'records[0].configHash': data => { delete data.records[0].configHash },
  }
  for (const [field, spoil] of Object.entries(change)) {
    it(`refuses a wrong ${field}`, async () => {
      const data = exported()
      spoil(data)
      await refused(data, field)
    })
  }

  it('refuses a key that is special in JavaScript', async () => {
    const json = JSON.stringify(exported())
    await refused(json.replace('"schemaVersion":1', '"schemaVersion":1,"__proto__":{"a":1}'), 'records[0].__proto__')
    await refused(json.replace('"schemaVersion":1', '"schemaVersion":1,"constructor":1'), 'records[0].constructor')
  })

  it('refuses broken JSON, other values and an empty export', async () => {
    for (const body of ['', '{', 'null', '[]', '"text"', JSON.stringify(exported([]))]) await refused(body)
  })

  it('refuses more than a megabyte', async () => {
    const response = await post(JSON.stringify(exported()) + ' '.repeat(MAX_BODY_BYTES))
    assert.equal(response.status, 413)
    const chunks = new ReadableStream({
      start(controller) {
        for (let i = 0; i < 20; i++) controller.enqueue(new Uint8Array(64 * 1024).fill(32))
        controller.close()
      },
    })
    const streamed = await fetch(`${base}/api/submissions`, { method: 'POST', body: chunks, duplex: 'half' })
    assert.equal(streamed.status, 413)
  })

  it('does not count the same record twice', async () => {
    const first = labRecord()
    await post(exported([first]))
    assert.equal((await post(exported([first]))).status, 409)
    const answer = await (await post(exported([first, labRecord()]))).json()
    assert.equal(answer.acceptedCount, 1)
    assert.equal((await stats()).submissions, 2)
  })
})

describe('what is stored', () => {
  it('has no code, record number, device model or exact time', async () => {
    const record = labRecord()
    const { withdrawalToken } = await (await post(exported([record]), { 'X-Research-Consent': '2026-12-r1' })).json()
    await stop()
    const bytes = readFileSync(dbPath, 'latin1')
    assert.match(bytes, /WebView 159/)
    assert.match(bytes, /2026-12-r1/)
    for (const secret of [withdrawalToken, record.id, 'Pixel', '10:23', '127.0.0.1']) assert.ok(!bytes.includes(secret), secret)
  })
})

describe('DELETE /api/submissions/:token', () => {
  it('deletes this submission completely and no other', async () => {
    const mine = labRecord()
    const { withdrawalToken } = await (await post(exported([mine, labRecord()]))).json()
    await post(exported())
    const response = await withdraw(withdrawalToken)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { deletedRecords: 2 })
    assert.equal((await stats()).submissions, 1)
    assert.equal((await withdraw(withdrawalToken)).status, 404)
    // Nothing remembers the record: it can be given again.
    assert.equal((await post(exported([mine]))).status, 201)
  })

  it('leaves no trace in the file', async () => {
    const { withdrawalToken } = await (await post(exported())).json()
    await withdraw(withdrawalToken)
    await stop()
    assert.doesNotMatch(readFileSync(dbPath, 'latin1'), /emdr_set|WebView/)
  })

  it('works after a restart', async () => {
    const { withdrawalToken } = await (await post(exported())).json()
    await stop()
    await start()
    assert.equal((await withdraw(withdrawalToken)).status, 200)
  })

  it('answers 404 to an unknown code', async () => {
    for (const token of ['x', 'A'.repeat(43), '%00', "' OR 1=1 --"]) assert.equal((await withdraw(encodeURIComponent(token))).status, 404)
    assert.equal((await withdraw('')).status, 404)
  })
})

describe('GET /api/stats', () => {
  it('stays closed until there are five submissions, and closes again', async () => {
    const tokens = []
    for (let count = 0; count < 5; count++) {
      assert.deepEqual(await stats(), { submissions: count, threshold: 5, ready: false })
      const worse = count < 2
      const record = labRecord({ after: worse ? 6 : 5, frameP95Ms: 10 + count })
      tokens.push((await (await post(exported([record]))).json()).withdrawalToken)
    }
    assert.deepEqual(await stats(), {
      submissions: 5, threshold: 5, ready: true, sessions: 5, sets: 10,
      worsening: { sessions: 5, share: 0.4 }, frameP95Ms: { median: 12, p95: 14 },
    })
    await withdraw(tokens[0])
    assert.deepEqual(await stats(), { submissions: 4, threshold: 5, ready: false })
  })

  it('many records of one submission do not open it', async () => {
    await post(exported(Array.from({ length: 12 }, () => labRecord())))
    assert.deepEqual(await stats(), { submissions: 1, threshold: 5, ready: false })
  })

  it('hides a number that fewer than five submissions stand behind', () => {
    const records = Array.from({ length: 5 }, (_, submission) => ({ submission, ...labRecord({ change: -2 }) }))
    records[0].checks = []
    records[1].sets = []
    const result = computeStats(records)
    assert.equal(result.ready, true)
    assert.equal(result.worsening, null)
    assert.equal(result.frameP95Ms, null)
  })
})

describe('the page', () => {
  it('serves its own files, with a strict policy, and nothing else', async () => {
    const page = await fetch(base)
    assert.equal(page.status, 200)
    assert.match(page.headers.get('content-security-policy'), /default-src 'none'; script-src 'self'/)
    const html = await page.text()
    for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) assert.equal((await fetch(base + url)).status, 200, url)
    assert.doesNotMatch(html, /https?:\/\/|\{\{/)
    for (const url of ['/server.mjs', '/data/research.sqlite', '/..%2fserver.mjs', '/public/app.mjs', '/__proto__']) {
      assert.equal((await fetch(base + url)).status, 404, url)
    }
    assert.equal((await fetch(base, { method: 'POST' })).status, 405)
  })

  it('cuts the notes only when asked, and leaves the history out', () => {
    const file = { ...exported([labRecord(), labRecord()], true), history: [{ note: 'дневник' }] }
    assert.deepEqual(prepareExport(file), { noteCount: 2, hasHistory: true, payload: null })
    const { payload } = prepareExport(file, { cutNotes: true })
    assert.doesNotMatch(JSON.stringify(payload), /личное|дневник|"note"|history/)
    assert.equal(file.records[0].note, 'личное')
    validateExport(payload)
  })

  it('shows every field that is sent, each with an explanation', async () => {
    const { payload } = prepareExport(exported([labRecord()]))
    const rows = listFields(payload)
    for (const [field] of rows) assert.ok(describeField(field), field)
    assert.equal(Object.values(FIELD_LABELS).flat().filter(Boolean).length, Object.keys(FIELD_LABELS).length * 2)
    // Everything in the JSON is in the table: rebuild the leaves from the text.
    const leaves = []
    JSON.parse(JSON.stringify(payload), (_, value) => { if (value === null || typeof value !== 'object') leaves.push(String(value)); return value })
    assert.deepEqual(rows.map(([, value]) => value).sort(), leaves.sort())
    assert.deepEqual(listFields({ sets: [] }), [['sets', '[ ]']])
    assert.equal((await post(payload)).status, 201)
  })

  it('shows what the server keeps: the second pass changes nothing', () => {
    const { payload } = prepareExport(exported([labRecord()]))
    assert.deepEqual(minimizeExport(payload), payload)
    assert.equal(payload.records[0].startedAt, '2026-12-20T10:00:00+03:00')
    assert.equal(payload.records[0].app.engine, 'WebView 159')
  })

  it('keeps only the family of the browser', () => {
    const desktop = 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'
    for (const [engine, short] of [
      [desktop, 'Chrome 159'], [`${desktop} Edg/159.0.0.0`, 'Edge 159'],
      ['Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0', 'Firefox 150'],
      ['Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', 'Safari 26'],
      ['меня зовут Анна', 'other'], ['', 'other'],
    ]) {
      assert.equal(shortEngine(engine), short)
      assert.equal(shortEngine(short), short)
    }
  })
})
