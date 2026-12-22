import 'fake-indexeddb/auto'
import { StrictMode } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRENT_CONSENT_VERSION, createConsentAcceptance, createStartedLabRecord, finalizeLabRecord, scheduleLaterCheck, type LabRecord } from '@/core'
import { createLabRecord, listLabRecords, loadConsent, saveConsent } from '@/features/lab'
import { db } from '@/shared/lib/db'
import { useLocaleStore } from '@/shared/lib/i18n/store'
import { LEAD_IN_MS, STALL_MS } from './ActiveSet'
import EmdrPage from './EmdrPage'
import { DEFAULT_SETTINGS } from './settings'

const engine = vi.hoisted(() => ({
  init: vi.fn(), start: vi.fn(), stop: vi.fn(), setPan: vi.fn(), setVolume: vi.fn(),
  onInterrupted: vi.fn<(callback: () => void) => () => void>(() => () => {}),
}))
vi.mock('@/features/audio', () => ({ useAudio: () => engine }))

const platform = vi.hoisted(() => ({
  exportJsonFile: vi.fn<(filename: string, json: string, title?: string) => Promise<void>>(async () => {}),
  scheduleLabReminder: vi.fn(async () => false),
  isHapticsSupported: vi.fn(() => true),
  triggerEdgeHaptic: vi.fn(),
  releaseAwake: vi.fn(),
}))
vi.mock('@/platform', async importOriginal => ({
  ...await importOriginal<typeof import('@/platform')>(),
  ...platform,
  acquireKeepAwake: () => platform.releaseAwake,
}))

// The test turns the frames by hand, so every set runs on a known clock.
let now = 5000
let nextFrame = 0
const queue = new Map<number, FrameRequestCallback>()

/** Lets the set run for a while at 60 frames per second. */
function run(ms: number) {
  act(() => {
    for (const end = now + ms; now < end && queue.size;) {
      now += 1000 / 60
      const callbacks = [...queue.values()]
      queue.clear()
      for (const callback of callbacks) callback(now)
    }
  })
}

const { cycleDurationMs: PASS, passesPerSet: PASSES } = DEFAULT_SETTINGS.params
let hidden = false

const pause = () => new Promise(resolve => setTimeout(resolve, 20))

function hide() {
  hidden = true
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
}

/** The page looks for due checks again, which takes a moment. */
async function comeBack() {
  hidden = false
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
    await pause()
  })
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const find = (name: string | RegExp) => screen.findByRole('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const surface = () => screen.queryByRole('button', { name: 'Остановить сет' })

async function records(): Promise<LabRecord[]> {
  return listLabRecords()
}

/** Waits until the last write has reached the database. */
async function saved(check: (record: LabRecord) => boolean): Promise<LabRecord> {
  return waitFor(async () => {
    const [record] = await records()
    expect(record && check(record)).toBe(true)
    return record
  })
}

function open(path = '/emdr') {
  return render(<StrictMode><MemoryRouter initialEntries={[path]}><EmdrPage /></MemoryRouter></StrictMode>)
}

async function giveConsent() {
  await saveConsent(createConsentAcceptance(CURRENT_CONSENT_VERSION, '2026-12-20T10:00:00+03:00', true))
}

/** Opens the page with the consent given and starts the first set. */
async function startSet(distress = '4') {
  await giveConsent()
  const page = open()
  fireEvent.click(await find(distress))
  click('Начать сет 1')
  expect(surface()).toBeInTheDocument()
  run(LEAD_IN_MS + 100)
  return page
}

beforeEach(async () => {
  hidden = false
  queue.clear()
  localStorage.clear()
  useLocaleStore.setState({ locale: 'ru' })
  await Promise.all([db.labRecords.clear(), db.consent.clear()])
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { queue.set(++nextFrame, callback); return nextFrame })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => { queue.delete(id) })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  const context: unknown = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as null)
})

afterEach(async () => {
  cleanup()
  // Leaving the page closes the record. That write belongs to this test, not to the next one.
  await pause()
  await waitFor(async () => expect((await records()).filter(({ status }) => status === 'started')).toEqual([]))
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('consent', () => {
  it('blocks the stimulation until an adult accepts, and is remembered', async () => {
    const page = open()
    const accept = await find('Понимаю, попробую')
    expect(accept).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Начать сет/ })).toBeNull()
    fireEvent.click(accept)
    expect(await loadConsent()).toBeNull()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Мне исполнилось 18 лет' }))
    fireEvent.click(accept)
    expect(screen.getByRole('heading', { name: 'Беспокойство сейчас' })).toHaveFocus()
    await waitFor(async () => {
      expect(await loadConsent()).toMatchObject({ version: CURRENT_CONSENT_VERSION, age18Confirmed: true })
    })
    expect(queue.size).toBe(0)
    expect(engine.start).not.toHaveBeenCalled()

    page.unmount()
    open()
    expect(await screen.findByRole('heading', { name: 'Беспокойство сейчас' })).toBeInTheDocument()
  })

  it('shows English texts, marked as English, in the languages without a reviewed translation', async () => {
    useLocaleStore.setState({ locale: 'de' })
    open()
    const accept = await find('I understand, I’ll try')
    expect(accept.closest('[lang]')).toHaveAttribute('lang', 'en')
  })
})

describe('before the first set', () => {
  it.each([['7', 7], ['Пропустить', undefined]])('one touch on "%s" is enough', async (name, distress) => {
    await giveConsent()
    open()
    fireEvent.click(await find(name))
    click('Начать сет 1')
    const record = await saved(({ status }) => status === 'started')
    expect(record.checks).toHaveLength(1)
    expect(record.checks[0]).toMatchObject({ moment: 'before', outcome: distress === undefined ? 'skipped' : 'answered' })
    expect(record.checks[0].distress).toBe(distress)
  })

  it('writes a started record as soon as the set starts, and none before', async () => {
    await giveConsent()
    open()
    fireEvent.click(await find('3'))
    expect(await records()).toHaveLength(0)
    click('Начать сет 1')
    const record = await saved(() => true)
    expect(record).toMatchObject({ status: 'started', consentVersion: CURRENT_CONSENT_VERSION, planned: DEFAULT_SETTINGS.params, sets: [] })
  })
})

describe('a set', () => {
  it('starts the sound, keeps the screen on and moves the sound with the dot', async () => {
    await startSet()
    await waitFor(() => expect(engine.start).toHaveBeenCalledWith(expect.objectContaining({ mode: 'bilateral', frequency: 196 })))
    engine.setPan.mockClear()
    run(PASS)
    const pans = engine.setPan.mock.calls.map(([pan]) => pan as number)
    expect(Math.max(...pans)).toBeGreaterThan(0.7)
    expect(Math.min(...pans)).toBeLessThan(-0.7)
    expect(platform.releaseAwake.mock.calls.length).toBeLessThanOrEqual(1) // StrictMode mounts twice
    expect(platform.triggerEdgeHaptic).not.toHaveBeenCalled()
  })

  it('stops at once when the screen is touched', async () => {
    await startSet()
    run(PASS * 2)
    engine.stop.mockClear()
    fireEvent.pointerDown(surface()!)
    expect(surface()).toBeNull()
    expect(queue.size).toBe(0)
    expect(engine.stop).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Сет 1 завершён' })).toBeInTheDocument()
    const record = await saved(({ sets }) => sets.length === 1)
    expect(record.sets[0]).toMatchObject({ endedBy: 'user', passesDone: 2, screenPx: [800, 400], frameGapCount: 0 })
    expect(record.sets[0].amplitudePx).toBeGreaterThan(250)
    expect(record.sets[0].amplitudePx).toBeLessThan(300)
    expect(record.sets[0].frameP95Ms).toBeCloseTo(16.7, 1)
  })

  it.each(['Escape', ' ', 'Enter'])('stops on the key "%s"', async key => {
    await startSet()
    fireEvent.keyDown(window, { key })
    expect(surface()).toBeNull()
  })

  it('ends when the page is hidden and does not come back by itself', async () => {
    await startSet()
    run(PASS)
    hide()
    expect(surface()).toBeNull()
    expect(queue.size).toBe(0)
    const record = await saved(({ sets }) => sets.length === 1)
    expect(record.sets[0]).toMatchObject({ endedBy: 'system', passesDone: 1 })

    engine.start.mockClear()
    await comeBack()
    run(PASS)
    expect(surface()).toBeNull()
    expect(engine.start).not.toHaveBeenCalled()
    expect((await records())[0].sets).toHaveLength(1)
  })

  it('ends when the system takes the sound away', async () => {
    await startSet()
    act(() => { engine.onInterrupted.mock.lastCall![0]() })
    expect(surface()).toBeNull()
    expect((await saved(({ sets }) => sets.length === 1)).sets[0].endedBy).toBe('system')
  })

  it('does not count passes that ran while nothing was drawn', async () => {
    await startSet()
    run(PASS)
    now += PASS * PASSES
    run(100)
    expect(surface()).toBeNull()
    expect((await saved(({ sets }) => sets.length === 1)).sets[0]).toMatchObject({ endedBy: 'system', passesDone: 1 })
  })

  it('waits for the movement again after a stall in the lead-in', async () => {
    await giveConsent()
    open()
    fireEvent.click(await find('4'))
    click('Начать сет 1')
    run(LEAD_IN_MS / 2)
    now += STALL_MS + 100
    run(LEAD_IN_MS / 2)
    expect(surface()).toBeInTheDocument()
    fireEvent.pointerDown(surface()!)
    expect((await saved(({ sets }) => sets.length === 1)).sets[0]).toMatchObject({ endedBy: 'user', passesDone: 0 })
  })

  it('gives one pulse for each turn when vibration is on', async () => {
    localStorage.setItem('saccada-emdr', JSON.stringify({ hapticEnabled: true, soundEnabled: false }))
    await startSet()
    run(PASS * 3 - 100)
    expect(platform.triggerEdgeHaptic).toHaveBeenCalledTimes(6)
    expect(engine.start).not.toHaveBeenCalled()
  })

  it('waits for the person after the last pass', async () => {
    await startSet()
    run(PASS * PASSES + 500)
    expect(surface()).toBeNull()
    expect(screen.getByText(`Проходов: ${PASSES} из ${PASSES}.`)).toBeInTheDocument()
    expect((await saved(({ sets }) => sets.length === 1)).sets[0]).toMatchObject({ endedBy: 'done', passesDone: PASSES })

    engine.start.mockClear()
    run(5000)
    expect(surface()).toBeNull()
    expect(engine.start).not.toHaveBeenCalled()
    // A late click from the touch that stopped the set must not land on a button.
    const next = button('Продолжить (сет 2)')
    expect(next.closest('section')).toHaveClass('pointer-events-none')
    await waitFor(() => expect(next.closest('section')).not.toHaveClass('pointer-events-none'))

    fireEvent.click(next)
    expect(surface()).toBeInTheDocument()
    run(LEAD_IN_MS + PASS + 200)
    fireEvent.pointerDown(surface()!)
    const record = await saved(({ sets }) => sets.length === 2)
    expect(record.sets.map(({ endedBy }) => endedBy)).toEqual(['done', 'user'])
    expect(await records()).toHaveLength(1)
  })

  it('is closed properly when the person leaves the page', async () => {
    const page = await startSet()
    run(PASS)
    page.unmount()
    expect(queue.size).toBe(0)
    const record = await saved(({ status }) => status !== 'started')
    expect(record).toMatchObject({ status: 'stopped', sets: [{ endedBy: 'user', passesDone: 1 }] })
  })
})

describe('when it gets worse', () => {
  it.each([['distress grows by 2', '6'], ['the change is -2', /^−2/]])('no new set is offered: %s', async (_, answer) => {
    await startSet('4')
    fireEvent.pointerDown(surface()!)
    expect(button('Продолжить (сет 2)')).toBeInTheDocument()
    click(answer)
    expect(screen.queryByRole('button', { name: /Продолжить/ })).toBeNull()

    click('Заземлиться')
    expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      expect.stringMatching(/^5/), expect.stringMatching(/^4/), expect.stringMatching(/^3/), expect.stringMatching(/^2/), expect.stringMatching(/^1/),
    ])
    click('Мне спокойнее')
    expect(screen.queryByRole('button', { name: /Продолжить|Начать сет/ })).toBeNull()

    // The bad moment stays in the notes even if the person answers nothing more.
    click('Закончить без ответов')
    const record = await saved(({ status }) => status !== 'started')
    expect(record).toMatchObject({ status: 'stopped', stopReason: 'worse' })
    expect(record.checks.find(({ moment }) => moment === 'after')).toMatchObject({ outcome: 'answered' })
    expect(screen.queryByRole('button', { name: 'Новая практика' })).toBeNull()
  })

  it('the final check asks what was noticed and leads to grounding once', async () => {
    await startSet('2')
    fireEvent.pointerDown(surface()!)
    click('Завершить и записать')
    expect(screen.queryByText('Что вы заметили?')).toBeNull()
    click('5')
    click('Тревога: сильно')
    click('Головокружение: слабо')
    click('Сохранить')
    expect(screen.getByRole('heading', { name: 'Вернитесь сюда, в комнату' })).toBeInTheDocument()
    click('Мне спокойнее')
    expect(screen.getByRole('heading', { name: 'Записано' })).toBeInTheDocument()
    const record = await saved(({ status }) => status === 'stopped')
    expect(record.checks.find(({ moment }) => moment === 'after')).toMatchObject({
      distress: 5, effects: [{ kind: 'anxiety', severity: 3 }, { kind: 'dizziness', severity: 1 }],
    })
  })
})

describe('after the practice', () => {
  const SECRET = 'Думал о разговоре с сестрой'

  async function finishWithNote() {
    await startSet('5')
    fireEvent.pointerDown(surface()!)
    click('Завершить и записать')
    click('3')
    click(/^\+1/)
    fireEvent.change(screen.getByRole('textbox', { name: /Личная заметка/ }), { target: { value: ` ${SECRET} ` } })
    click('Завтра')
    click('Сохранить')
    return saved(({ status }) => status === 'completed')
  }

  it('saves the answers, the note and the later check', async () => {
    const record = await finishWithNote()
    expect(record.note).toBe(SECRET)
    expect(record.checks).toMatchObject([
      { moment: 'before', distress: 5 }, { moment: 'after', distress: 3, change: 1 }, { moment: 'later', delay: 'next_day', outcome: 'pending' },
    ])
    expect(platform.scheduleLabReminder).toHaveBeenCalledWith(record.id, 'Saccada', expect.not.stringContaining('EMDR'), record.checks[2].dueAt)
  })

  it('exports without the personal note unless it is asked for', async () => {
    await finishWithNote()
    click('Открыть записки')
    expect(await screen.findByText(SECRET)).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Включить личные заметки' })).not.toBeChecked()
    click('Экспортировать JSON')
    await waitFor(() => expect(platform.exportJsonFile).toHaveBeenCalledTimes(1))
    const [filename, json] = platform.exportJsonFile.mock.lastCall!
    expect(filename).toMatch(/^saccada-emdr-\d{4}-\d\d-\d\d\.json$/)
    expect(json).toContain('"distress": 3')
    expect(json).not.toContain(SECRET)
    expect(json).not.toContain('"note"')

    fireEvent.click(screen.getByRole('checkbox', { name: 'Включить личные заметки' }))
    click('Экспортировать JSON')
    await waitFor(() => expect(platform.exportJsonFile).toHaveBeenCalledTimes(2))
    expect(platform.exportJsonFile.mock.lastCall![1]).toContain(SECRET)
  })

  it('deletes a note only after a second touch', async () => {
    await finishWithNote()
    click('Открыть записки')
    fireEvent.click(await find('Удалить'))
    expect(await records()).toHaveLength(1)
    click('Удалить')
    await waitFor(async () => expect(await records()).toHaveLength(0))
    expect(await screen.findByText('Здесь появятся записки о ваших сетах.')).toBeInTheDocument()
  })
})

describe('on opening', () => {
  const started = (id: string) => createStartedLabRecord({
    id, consentVersion: CURRENT_CONSENT_VERSION, app: { version: '0', commit: 'test', platform: 'web', engine: 'test' },
    startedAt: '2026-12-20T10:00:00+03:00', tzOffsetMin: 180, planned: DEFAULT_SETTINGS.params,
  })

  it('closes a record left open by a crash', async () => {
    await createLabRecord(started('crashed'))
    open('/emdr?tab=notes')
    expect(await screen.findByText(/^Прервана/)).toBeInTheDocument()
    expect((await records())[0].status).toBe('interrupted')
  })

  it('asks the later question on top, and one touch answers it', async () => {
    await createLabRecord(finalizeLabRecord(scheduleLaterCheck(started('old'), 'next_day', '2026-12-21T10:00:00+03:00'), 'completed'))
    await giveConsent()
    open()
    const card = within(await screen.findByRole('region', { name: 'Прошло время после практики — как вы сейчас?' }))
    fireEvent.click(card.getByRole('button', { name: '2' }))
    const record = await saved(({ checks }) => checks[0].outcome === 'answered')
    expect(record.checks[0]).toMatchObject({ moment: 'later', distress: 2 })
    fireEvent.click(card.getByRole('button', { name: 'Готово' }))
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('survives damaged settings', async () => {
    localStorage.setItem('saccada-emdr', '{"passesPerSet":"many","cycleDurationMs":-5,"trajectory":"spiral","volume":null}')
    await startSet()
    expect((await saved(() => true)).planned).toEqual(DEFAULT_SETTINGS.params)
  })
})
