import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { MAX_BODY_BYTES, SchemaError, minimizeExport, validateExport } from './public/schema.mjs'

/** Fewer submissions than this, and the numbers could be traced back to a person. */
export const K_ANONYMITY = 5

const HERE = import.meta.dirname
const DEFAULT_DB = path.join(HERE, 'data', 'research.sqlite')

/** Nothing outside this list can be read from the disk. */
const FILES = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.mjs': ['public/app.mjs', 'text/javascript; charset=utf-8'],
  '/prepare.mjs': ['public/prepare.mjs', 'text/javascript; charset=utf-8'],
  '/schema.mjs': ['public/schema.mjs', 'text/javascript; charset=utf-8'],
  '/style.css': ['public/style.css', 'text/css; charset=utf-8'],
}

const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
}

class HttpError extends Error {
  constructor(status, body) {
    super(body.error)
    this.status = status
    this.body = body
  }
}

const sha256 = value => createHash('sha256').update(value).digest('hex')

/* ---------- storage ---------- */

function openStore(dbPath) {
  if (dbPath !== ':memory:') mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(dbPath)
  // secure_delete overwrites withdrawn data with zeros instead of only forgetting where it was.
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      received_on TEXT NOT NULL,
      consent_version TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS records (
      record_hash TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      data TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS records_by_submission ON records(submission_id);
  `)
  const addSubmission = db.prepare('INSERT INTO submissions (id, token_hash, received_on, consent_version) VALUES (?, ?, ?, ?)')
  const addRecord = db.prepare('INSERT OR IGNORE INTO records (record_hash, submission_id, data) VALUES (?, ?, ?)')
  const findSubmission = db.prepare('SELECT id FROM submissions WHERE token_hash = ?')
  const removeRecords = db.prepare('DELETE FROM records WHERE submission_id = ?')
  const removeSubmission = db.prepare('DELETE FROM submissions WHERE id = ?')
  const allRecords = db.prepare('SELECT submission_id, data FROM records')

  function transaction(task) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = task()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  return {
    add(records, consentVersion) {
      const withdrawalToken = randomBytes(32).toString('base64url')
      const submissionId = randomUUID()
      const acceptedCount = transaction(() => {
        addSubmission.run(submissionId, sha256(withdrawalToken), new Date().toISOString().slice(0, 10), consentVersion)
        let added = 0
        for (const { id, ...record } of records) {
          added += Number(addRecord.run(sha256(id), submissionId, JSON.stringify(record)).changes)
        }
        if (!added) throw new HttpError(409, { error: 'already_submitted' })
        return added
      })
      return { submissionId, acceptedCount, withdrawalToken }
    },

    /** How many records are gone, or null if the code is unknown. */
    withdraw(token) {
      return transaction(() => {
        const submission = findSubmission.get(sha256(token))
        if (!submission) return null
        const deleted = Number(removeRecords.run(submission.id).changes)
        removeSubmission.run(submission.id)
        return deleted
      })
    },

    records: () => allRecords.all().map(row => ({ submission: row.submission_id, ...JSON.parse(row.data) })),
    close: () => db.close(),
  }
}

/* ---------- statistics ---------- */

/** The same rule as in the app: distress up by 2 or more, or "worse" compared with the start. */
export function isWorsening(before, after, change) {
  return (before !== undefined && after !== undefined && after - before >= 2) || (change !== undefined && change <= -2)
}

/** true or false, or null when the person left no answers to judge by. */
function gotWorse({ checks, stopReason }) {
  if (stopReason === 'worse') return true
  const before = checks.find(check => check.moment === 'before')?.distress
  const later = checks.filter(check => check.moment !== 'before')
  if (later.some(check => isWorsening(before, check.distress, check.change))) return true
  const known = later.some(check => check.change !== undefined || (before !== undefined && check.distress !== undefined))
  return known ? false : null
}

function percentile(sorted, share) {
  return sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)]
}

/** Each number needs five submissions behind it, not only the page as a whole. */
function enough(items) {
  return new Set(items.map(item => item.submission)).size >= K_ANONYMITY
}

export function computeStats(records) {
  const submissions = new Set(records.map(record => record.submission)).size
  if (submissions < K_ANONYMITY) return { submissions, threshold: K_ANONYMITY, ready: false }

  const judged = records.map(record => ({ submission: record.submission, worse: gotWorse(record) })).filter(item => item.worse !== null)
  const frames = records.flatMap(({ submission, sets }) => sets.map(set => ({ submission, ms: set.frameP95Ms }))).filter(item => item.ms > 0)
  const sorted = frames.map(item => item.ms).sort((a, b) => a - b)
  return {
    submissions,
    threshold: K_ANONYMITY,
    ready: true,
    sessions: records.length,
    sets: records.reduce((sum, record) => sum + record.sets.length, 0),
    worsening: enough(judged)
      ? { sessions: judged.length, share: Math.round(judged.filter(item => item.worse).length / judged.length * 100) / 100 }
      : null,
    frameP95Ms: enough(frames) ? { median: percentile(sorted, 0.5), p95: percentile(sorted, 0.95) } : null,
  }
}

/* ---------- HTTP ---------- */

async function readBody(request) {
  const tooLarge = () => new HttpError(413, { error: 'too_large', maxBytes: MAX_BODY_BYTES })
  if (Number(request.headers['content-length']) > MAX_BODY_BYTES) throw tooLarge()
  const chunks = []
  let size = 0
  // The stream stays open after an error, or the client would never see the answer.
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw tooLarge()
    chunks.push(chunk)
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch {
    throw new HttpError(400, { error: 'invalid_json' })
  }
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
}

/**
 * Starts listening and returns the http.Server. Writes no log of requests:
 * neither addresses nor contents. `port: 0` picks a free port.
 */
export function createResearchServer({ dbPath = DEFAULT_DB, port = 8787, host = '127.0.0.1', contact = '' } = {}) {
  const store = openStore(dbPath)
  const files = Object.fromEntries(Object.entries(FILES).map(([url, [file, type]]) => [url, { type, body: readFileSync(path.join(HERE, file), 'utf8') }]))
  files['/'].body = files['/'].body.replaceAll('{{contact}}', () => escapeHtml(contact || '—'))
  let stats = null

  async function route(request) {
    const { method } = request
    const [pathname] = request.url.split('?')

    if (pathname === '/api/submissions') {
      if (method !== 'POST') throw new HttpError(405, { error: 'method_not_allowed' })
      const data = await readBody(request)
      validateExport(data)
      const consent = request.headers['x-research-consent']
      const result = store.add(minimizeExport(data).records, /^\d{4}-\d{2}-r\d{1,3}$/.test(consent ?? '') ? consent : null)
      stats = null
      return [201, result]
    }
    if (pathname.startsWith('/api/submissions/')) {
      if (method !== 'DELETE') throw new HttpError(405, { error: 'method_not_allowed' })
      const deletedRecords = store.withdraw(pathname.slice('/api/submissions/'.length))
      if (deletedRecords === null) throw new HttpError(404, { error: 'not_found' })
      stats = null
      return [200, { deletedRecords }]
    }
    if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, { error: 'method_not_allowed' })
    if (pathname === '/api/stats') return [200, stats ??= computeStats(store.records())]
    if (Object.hasOwn(files, pathname)) return [200, files[pathname].body, files[pathname].type]
    throw new HttpError(404, { error: 'not_found' })
  }

  const server = createServer(async (request, response) => {
    let answer
    try {
      answer = await route(request)
    } catch (error) {
      if (error instanceof SchemaError) answer = [400, { error: 'invalid_record', field: error.path, reason: error.reason }]
      else if (error instanceof HttpError) answer = [error.status, error.body]
      else {
        console.error('Request failed:', error instanceof Error ? error.name : 'unknown error')
        answer = [500, { error: 'server_error' }]
      }
    }
    const [status, body, type = 'application/json; charset=utf-8'] = answer
    // The rest of an oversized body is not worth reading.
    if (!request.complete) response.setHeader('Connection', 'close')
    response.writeHead(status, { ...HEADERS, 'Content-Type': type })
    response.end(request.method === 'HEAD' ? undefined : type.startsWith('application/json') ? JSON.stringify(body) : body)
  })
  server.requestTimeout = 30_000
  server.on('close', () => store.close())
  server.listen(port, host)
  return server
}

if (import.meta.main) {
  const { PORT, HOST, RESEARCH_DB, RESEARCH_CONTACT } = process.env
  const server = createResearchServer({
    port: PORT ? Number(PORT) : undefined, host: HOST, dbPath: RESEARCH_DB, contact: RESEARCH_CONTACT,
  })
  server.on('listening', () => {
    const { address, port } = server.address()
    console.log(`Saccada research portal: http://${address}:${port}`)
    if (!RESEARCH_CONTACT) console.warn('RESEARCH_CONTACT is not set: the page has nobody to write to.')
  })
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { server.close(); server.closeIdleConnections() })
}
