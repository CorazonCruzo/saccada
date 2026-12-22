import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/shared/lib/db'
import { SessionRecorder, saveSession } from './sessionRecorder'

const start = { patternId: 'trataka', patternName: 'Trataka', elapsed: 0, completed: false, timestamp: 1000 }
const all = () => db.sessions.toArray()
/** Dexie writes in order, so a read sees everything asked for before it. */
const settle = () => new Promise(resolve => setTimeout(resolve, 20))

async function started() {
  const recorder = new SessionRecorder()
  recorder.start(start)
  await vi.waitFor(() => expect(recorder.id).toBeDefined())
  return recorder
}

beforeEach(async () => { await db.sessions.clear() })

describe('SessionRecorder', () => {
  it('leaves an unfinished record as soon as the practice starts', async () => {
    const recorder = await started()
    expect(await all()).toEqual([{ ...start, id: recorder.id }])
  })

  it('saves the elapsed time after a second and then every ten', async () => {
    const recorder = await started()
    const update = vi.spyOn(db.sessions, 'update')
    for (let ms = 200; ms <= 12_000; ms += 200) recorder.progress(ms)
    await settle()
    expect(update.mock.calls.map(([, changes]) => changes)).toEqual([{ elapsed: 1000 }, { elapsed: 11_000 }])
    update.mockRestore()
  })

  it('keeps the record when the practice is paused in its first second', async () => {
    const recorder = await started()
    recorder.pause(400.4)
    recorder.finish({ elapsed: 5000.6, completed: true })
    await settle()
    expect(await all()).toEqual([{ ...start, id: recorder.id, elapsed: 5001, completed: true }])
  })

  it('leaves no record of a practice shorter than a second', async () => {
    const recorder = await started()
    recorder.finish({ elapsed: 999 })
    await settle()
    expect(await all()).toEqual([])
  })

  it('does not break the practice when storage fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const add = vi.spyOn(db.sessions, 'add').mockRejectedValueOnce(new Error('full'))
    const recorder = new SessionRecorder()
    recorder.start(start)
    recorder.finish({ elapsed: 5000 })
    await settle()
    expect(recorder.id).toBeUndefined()
    expect(error).toHaveBeenCalledOnce()
    add.mockRestore()
    error.mockRestore()
  })
})

describe('saveSession', () => {
  it('updates the record of the practice', async () => {
    const recorder = await started()
    await saveSession({ ...start, dbId: recorder.id, elapsed: 5000, change: -2 })
    expect(await all()).toEqual([{ ...start, id: recorder.id, elapsed: 5000, change: -2 }])
  })

  it('adds one record if there was none, however often it is called', async () => {
    const session = { ...start, elapsed: 5000 }
    await Promise.all([saveSession(session), saveSession(session)])
    await saveSession({ ...session, note: 'Тихо' })
    expect(await all()).toEqual([{ ...session, id: expect.any(Number), note: 'Тихо' }])
  })

  it('does not bring back a deleted record', async () => {
    const recorder = await started()
    await db.sessions.clear()
    await saveSession({ ...start, dbId: recorder.id, elapsed: 5000 })
    expect(await all()).toEqual([])
  })
})
