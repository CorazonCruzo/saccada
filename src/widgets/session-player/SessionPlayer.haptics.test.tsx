import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { allPatterns, emdrClassic, patternsById, trataka, type PatternConfig } from '@/entities/pattern'
import type { FrameInfo } from '@/features/animation'
import { SessionPlayer } from './SessionPlayer'

const { frame, detect } = vi.hoisted(() => ({
  frame: { current: undefined as ((info: FrameInfo) => void) | undefined },
  detect: vi.fn(),
}))

vi.mock('@/features/animation', () => ({
  PracticeBackground: () => null,
  useAnimationLoop: (...args: unknown[]) => { frame.current = args[5] as (info: FrameInfo) => void },
}))
vi.mock('@/features/haptics', () => ({ createEdgeDetector: () => detect }))

const info: FrameInfo = {
  dotXNormalized: 0.3, dotYNormalized: -0.6, dotX: 0, dotY: 0, canvasW: 390, canvasH: 844,
  phaseIndex: 0, phaseType: 'movement',
}

function play(pattern: PatternConfig, hapticEnabled = true) {
  const view = render(<SessionPlayer pattern={pattern} isPlaying hapticEnabled={hapticEnabled} />)
  frame.current!(info)
  view.unmount()
}

beforeEach(() => {
  detect.mockClear()
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it.each(allPatterns.map(pattern => [pattern.id, pattern.trajectory]))('%s (%s) reports edges along its own axis, and none for a fixed gaze', (id, trajectory) => {
  play(patternsById[id])
  if (trajectory === 'fixation') expect(detect).not.toHaveBeenCalled()
  else expect(detect.mock.calls).toEqual([[trajectory === 'vertical' ? info.dotYNormalized : info.dotXNormalized]])
})

it('stays silent with haptics off', () => {
  play(emdrClassic, false)
  play(trataka, false)
  expect(detect).not.toHaveBeenCalled()
})
