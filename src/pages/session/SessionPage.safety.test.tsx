import 'fake-indexeddb/auto'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { trataka } from '@/entities/pattern'
import { useSessionStore } from '@/entities/session'
import { translations } from '@/shared/lib/i18n/translations'
import SessionPage from './SessionPage'

type PhaseType = 'movement' | 'fixation' | 'eyes-closed'

const { audioEngine, player } = vi.hoisted(() => ({
  audioEngine: {
    init: vi.fn(), start: vi.fn(), pause: vi.fn(), resume: vi.fn(), stop: vi.fn(),
    setVolume: vi.fn(), strikePhaseTransition: vi.fn(),
  },
  player: {
    isPlaying: false,
    onDotMove: undefined as ((x: number, y: number, w: number, h: number, index: number, type: PhaseType) => void) | undefined,
  },
}))

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('@/features/audio', async () => ({
  useAudio: () => audioEngine,
  detectPhaseTransition: (await import('@/features/audio/phaseTransitionDetector')).detectPhaseTransition,
}))
vi.mock('@/widgets/session-player', () => ({
  SessionPlayer: (props: typeof player) => {
    player.isPlaying = props.isPlaying
    player.onDotMove = props.onDotMove
    return null
  },
}))

const { showMore } = translations.en.common
const { resume } = translations.en.session
const state = () => useSessionStore.getState().sessionState

async function startSession(settings: { soundEnabled: boolean; hapticEnabled: boolean }) {
  useSessionStore.setState({
    sessionState: 'countdown', selectedPattern: trataka, sessionDuration: 600_000,
    guidedMode: false, eyeTrackingEnabled: false, ...settings,
  })
  const view = render(<SessionPage />)
  for (let i = 0; i < 3; i++) await act(async () => { vi.advanceTimersByTime(1000) })
  expect(state()).toBe('active')
  return view
}

const enter = (type: PhaseType, index: number) => act(() => player.onDotMove!(0, 0, 390, 844, index, type))

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'vibrate', { value: vi.fn(), configurable: true })
  Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(navigator, 'vibrate')
  Reflect.deleteProperty(navigator, 'maxTouchPoints')
})

describe('closing the practice info', () => {
  it.each([
    ['the close button', () => fireEvent.click(screen.getByRole('button', { name: 'Close' }))],
    ['Escape', () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })],
  ])('with %s leaves the session paused until Resume', async (_, close) => {
    const view = await startSession({ soundEnabled: true, hapticEnabled: false })
    fireEvent.click(screen.getByRole('button', { name: showMore }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(state()).toBe('paused')

    act(close)
    await act(async () => { vi.advanceTimersByTime(5000) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(state()).toBe('paused')
    expect(player.isPlaying).toBe(false)
    expect(audioEngine.resume).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: resume }))
    expect(state()).toBe('active')
    expect(player.isPlaying).toBe(true)
    expect(audioEngine.resume).toHaveBeenCalled()
    view.unmount()
  })
})

describe('eyes-closed signals', () => {
  it('reach the hand with the sound off', async () => {
    const view = await startSession({ soundEnabled: false, hapticEnabled: true })
    enter('fixation', 0)
    expect(navigator.vibrate).not.toHaveBeenCalled()
    enter('eyes-closed', 1)
    enter('eyes-closed', 1)
    expect(vi.mocked(navigator.vibrate).mock.calls).toEqual([[60]])
    enter('fixation', 2)
    expect(vi.mocked(navigator.vibrate).mock.calls).toEqual([[60], [[50, 120, 50]]])
    expect(audioEngine.strikePhaseTransition).not.toHaveBeenCalled()
    view.unmount()
  })

  it('use both channels when both are on', async () => {
    const view = await startSession({ soundEnabled: true, hapticEnabled: true })
    enter('fixation', 0)
    enter('eyes-closed', 1)
    enter('fixation', 2)
    expect(audioEngine.strikePhaseTransition.mock.calls).toEqual([['close'], ['open']])
    expect(navigator.vibrate).toHaveBeenCalledTimes(2)
    view.unmount()
  })

  it('do not vibrate when haptics are off', async () => {
    const view = await startSession({ soundEnabled: true, hapticEnabled: false })
    enter('fixation', 0)
    enter('eyes-closed', 1)
    enter('fixation', 2)
    expect(navigator.vibrate).not.toHaveBeenCalled()
    expect(audioEngine.strikePhaseTransition).toHaveBeenCalledTimes(2)
    view.unmount()
  })
})
