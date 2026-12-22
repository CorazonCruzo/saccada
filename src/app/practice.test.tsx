import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRENT_CONSENT_VERSION, createConsentAcceptance } from '@/core'
import { trataka } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { loadConsent, saveConsent } from '@/features/lab'
import { acceptConsent, refreshConsent, resetConsent, safetyRu } from '@/features/safety'
import { db } from '@/shared/lib/db'
import { useLocaleStore } from '@/shared/lib/i18n/store'
import { translations } from '@/shared/lib/i18n/translations'
import { AppRouter } from './router'

const engine = vi.hoisted(() => ({
  init: vi.fn(), start: vi.fn(), stop: vi.fn(), pause: vi.fn(), resume: vi.fn(), setPan: vi.fn(), setVolume: vi.fn(),
  onInterrupted: () => () => {},
}))
vi.mock('@/features/audio', async importOriginal => ({
  ...await importOriginal<typeof import('@/features/audio')>(), useAudio: () => engine,
}))
vi.mock('@/widgets/session-player', () => ({ SessionPlayer: () => <div data-testid="player" /> }))
vi.mock('@/pages/home/PracticeDial', () => ({ PracticeDial: () => null }))

const t = translations.ru
const { consent, grounding, change, worse } = safetyRu
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const begin = t.sessionSettings.beginSession
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

function open(path: string) {
  window.history.replaceState(null, '', path)
  return render(<AppRouter />)
}

async function accept() {
  fireEvent.click(await screen.findByRole('checkbox', { name: consent.age }))
  fireEvent.click(button(consent.accept))
}

/** Three seconds of countdown, then the practice itself. */
async function practise(ms: number) {
  for (let i = 0; i < 3; i++) await wait(1000)
  await wait(ms)
}

beforeEach(async () => {
  // IndexedDB keeps its own timers.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'], shouldAdvanceTime: true })
  vi.stubGlobal('scrollTo', vi.fn())
  Element.prototype.scrollTo = vi.fn()
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  useLocaleStore.setState({ locale: 'ru' })
  useSessionStore.setState({ selectedPattern: trataka, sessionDuration: 600_000, eyeTrackingEnabled: false, soundEnabled: true, lastSession: null })
  await db.sessions.clear()
  await resetConsent()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('one consent for every practice', () => {
  it('is asked before the first practice, starts it, and is not asked again', async () => {
    open('/')
    fireEvent.click(button(begin))
    expect(await screen.findByRole('heading', { name: consent.title })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
    expect(button(consent.accept)).toBeDisabled()
    expect(engine.start).not.toHaveBeenCalled()

    await accept()
    expect(window.location.pathname).toBe('/session')
    await waitFor(async () => expect(await loadConsent()).toMatchObject({ version: CURRENT_CONSENT_VERSION, age18Confirmed: true }))

    cleanup()
    open('/')
    fireEvent.click(button(begin))
    expect(window.location.pathname).toBe('/session')
    expect(screen.queryByRole('heading', { name: consent.title })).toBeNull()

    cleanup()
    open('/emdr')
    expect(await screen.findByRole('heading', { name: safetyRu.distressNow })).toBeInTheDocument()
    await wait(100)
  })

  it('given in the EMDR sets, covers the practices too', async () => {
    open('/emdr')
    await accept()
    await wait(100)
    cleanup()
    open('/')
    fireEvent.click(button(begin))
    expect(window.location.pathname).toBe('/session')
  })

  it.each(['/session', '/calibration'])('cannot be walked around with a link to %s', async path => {
    open(path)
    expect(await screen.findByRole('heading', { name: consent.title })).toBeInTheDocument()
    await practise(5000)
    expect(screen.queryByTestId('player')).toBeNull()
    expect(await db.sessions.count()).toBe(0)
  })

  it('is nothing without the age', async () => {
    expect(acceptConsent(false)).toBe(false)
    expect(await refreshConsent()).toBeNull()
  })

  it('is asked again when the text has changed', async () => {
    await saveConsent(createConsentAcceptance('2020-01-v0', '2020-01-01T10:00:00+00:00', true))
    await refreshConsent()
    open('/')
    fireEvent.click(button(begin))
    expect(await screen.findByRole('heading', { name: consent.title })).toBeInTheDocument()
  })

  it('still lets a person practise when the device cannot store it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(db.consent, 'put').mockRejectedValue(new Error('full'))
    open('/')
    fireEvent.click(button(begin))
    await accept()
    await practise(200)
    expect(engine.start).toHaveBeenCalledOnce()
    await waitFor(() => expect(error).toHaveBeenCalledOnce())
  })

  it('opens the settings and the preview without starting anything', async () => {
    open('/')
    fireEvent.click(button(t.sessionSettings.title))
    fireEvent.click(await screen.findByRole('button', { name: t.home.preview }))
    await accept()
    expect(await screen.findByTestId('player')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
    expect(engine.start).not.toHaveBeenCalled()
  })
})

describe('from the start to the results', () => {
  beforeEach(async () => {
    await saveConsent(createConsentAcceptance(CURRENT_CONSENT_VERSION, '2026-12-20T10:00:00+00:00', true))
    await refreshConsent()
  })

  async function finish(ms: number) {
    open('/session')
    await practise(ms)
    expect(await db.sessions.toArray()).toMatchObject([{ patternId: 'trataka', completed: false }])
    fireEvent.keyDown(window, { key: 'Escape' })
    await wait(3000)
    expect(window.location.pathname).toBe('/reflection')
  }

  it('writes one record and adds the answers to it', async () => {
    await finish(4000)
    const save = button(t.reflection.save)
    expect(save).toBeDisabled()
    fireEvent.click(button(new RegExp(change[1])))
    fireEvent.click(button(/^4\/5/))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Тихо' } })
    fireEvent.click(save)
    expect(window.location.pathname).toBe('/results')
    expect(button(t.results.repeatSession)).toBeInTheDocument()
    await waitFor(async () => expect(await db.sessions.toArray()).toEqual([
      expect.objectContaining({ patternId: 'trataka', completed: false, change: 1, reflectionRating: 4, note: 'Тихо' }),
    ]))

    // Opened once more, for example with the browser's back button.
    cleanup()
    open('/results')
    await wait(100)
    expect(await db.sessions.count()).toBe(1)
  })

  it.each([-2, -3])('offers grounding instead of another practice when the change is %s', async value => {
    await finish(4000)
    fireEvent.click(button(new RegExp(change[value])))
    // Saved before any other button is touched.
    await waitFor(async () => expect(await db.sessions.toArray()).toMatchObject([{ change: value }]))
    expect(screen.getByRole('alert')).toHaveTextContent(worse)
    expect(screen.queryByRole('button', { name: t.reflection.save })).toBeNull()

    fireEvent.click(button(grounding.start))
    expect(screen.getByRole('heading', { name: grounding.title })).toBeInTheDocument()
    fireEvent.click(button(grounding.calmer))

    expect(window.location.pathname).toBe('/results')
    expect(screen.queryByRole('button', { name: t.results.repeatSession })).toBeNull()
    expect(screen.queryByRole('button', { name: t.results.newSession })).toBeNull()
    expect(screen.getByText(worse)).toBeInTheDocument()
    expect(await db.sessions.count()).toBe(1)
  })

  it('does not take "a little worse" for a worsening', async () => {
    await finish(4000)
    fireEvent.click(button(new RegExp(change[-1])))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(button(t.reflection.save)).toBeEnabled()
  })

  it('keeps the time of a practice left with the back button', async () => {
    const view = open('/session')
    await practise(6400)
    view.unmount()
    await waitFor(async () => {
      const [record] = await db.sessions.toArray()
      expect(record.completed).toBe(false)
      expect(record.elapsed).toBeGreaterThanOrEqual(6000)
    })
  })
})
