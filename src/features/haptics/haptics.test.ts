import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { allPatterns, type PatternConfig } from '@/entities/pattern'
import { motionPoint, practiceScale } from '@/features/animation'
import { canVibrate, createEdgeDetector, pulseEdge, pulseEyesClose, pulseEyesOpen, pulseTransition } from './haptics'

// The module remembers when an eyes signal ends. Every test starts well after it.
let now = 0

describe('haptics', () => {
  let savedMaxTouchPoints: PropertyDescriptor | undefined
  let savedOntouchstart: PropertyDescriptor | undefined

  beforeEach(() => {
    now += 10_000
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    // Mock navigator.vibrate
    Object.defineProperty(navigator, 'vibrate', {
      value: vi.fn(),
      writable: true,
      configurable: true,
    })
    // Mock touch support (mobile device)
    savedMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')
    Object.defineProperty(navigator, 'maxTouchPoints', {
      value: 1,
      writable: true,
      configurable: true,
    })
    savedOntouchstart = Object.getOwnPropertyDescriptor(globalThis, 'ontouchstart')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    // Restore maxTouchPoints
    if (savedMaxTouchPoints) {
      Object.defineProperty(navigator, 'maxTouchPoints', savedMaxTouchPoints)
    } else {
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true })
    }
    // Restore ontouchstart
    if (savedOntouchstart) {
      Object.defineProperty(globalThis, 'ontouchstart', savedOntouchstart)
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (globalThis as any).ontouchstart
    }
  })

  describe('canVibrate', () => {
    it('returns true when vibrate and touch are available', () => {
      expect(canVibrate()).toBe(true)
    })

    it('returns false when navigator.vibrate is absent', () => {
      const descriptor = Object.getOwnPropertyDescriptor(navigator, 'vibrate')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (navigator as any).vibrate
      expect(canVibrate()).toBe(false)
      if (descriptor) {
        Object.defineProperty(navigator, 'vibrate', descriptor)
      }
    })

    it('returns false on desktop (no touch, even with vibrate API)', () => {
      Object.defineProperty(navigator, 'maxTouchPoints', {
        value: 0,
        writable: true,
        configurable: true,
      })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (globalThis as any).ontouchstart
      expect(canVibrate()).toBe(false)
    })

    it('returns true when ontouchstart exists even if maxTouchPoints is 0', () => {
      Object.defineProperty(navigator, 'maxTouchPoints', {
        value: 0,
        writable: true,
        configurable: true,
      })
      Object.defineProperty(globalThis, 'ontouchstart', {
        value: null,
        writable: true,
        configurable: true,
      })
      expect(canVibrate()).toBe(true)
    })
  })

  describe('pulseEdge', () => {
    it('calls vibrate with 15ms', () => {
      pulseEdge()
      expect(navigator.vibrate).toHaveBeenCalledWith(15)
    })
  })

  describe('pulseTransition', () => {
    it('calls vibrate with 40ms', () => {
      pulseTransition()
      expect(navigator.vibrate).toHaveBeenCalledWith(40)
    })
  })

  describe('eyes signals', () => {
    it('closing is one long pulse and opening is a double one', () => {
      pulseEyesClose()
      expect(navigator.vibrate).toHaveBeenLastCalledWith(60)
      pulseEyesOpen()
      expect(navigator.vibrate).toHaveBeenLastCalledWith([50, 120, 50])
      expect(navigator.vibrate).toHaveBeenCalledTimes(2)
    })

    it('an edge pulse never cuts off a signal meant for closed eyes', () => {
      pulseEyesOpen()
      now += 219
      pulseEdge()
      expect(navigator.vibrate).toHaveBeenCalledTimes(1)
      now += 1
      pulseEdge()
      expect(navigator.vibrate).toHaveBeenLastCalledWith(15)

      pulseEyesClose()
      now += 59
      pulseEdge()
      expect(navigator.vibrate).toHaveBeenLastCalledWith(60)
      now += 1
      pulseEdge()
      expect(navigator.vibrate).toHaveBeenLastCalledWith(15)
    })

    it('is a no-op without vibration support', () => {
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true })
      Reflect.deleteProperty(globalThis, 'ontouchstart')
      pulseEyesClose()
      pulseEyesOpen()
      expect(navigator.vibrate).not.toHaveBeenCalled()
    })
  })

  describe('createEdgeDetector', () => {
    it('does not pulse on first call', () => {
      const detect = createEdgeDetector()
      detect(0.9)
      // First call sets initial direction, no pulse
      expect(navigator.vibrate).not.toHaveBeenCalled()
    })

    it('does not pulse during steady movement in one direction', () => {
      const detect = createEdgeDetector()
      detect(0.5)
      detect(0.7)
      detect(0.9)
      expect(navigator.vibrate).not.toHaveBeenCalled()
    })

    it('pulses when direction reverses at edge', () => {
      const detect = createEdgeDetector()
      // Move up toward edge
      detect(0.7)
      detect(0.8)
      detect(0.95)
      detect(0.90) // direction reversal
      expect(navigator.vibrate).toHaveBeenCalledWith(15)
    })

    it('does not pulse when direction reverses near the centre', () => {
      const detect = createEdgeDetector()
      for (const value of [0, 0.06, 0.12, 0.06, -0.05, -0.1, 0, 0.1, 0]) detect(value)
      expect(navigator.vibrate).not.toHaveBeenCalled()
    })

    it('counts the very first turn from rest once it is over 0.15 from the centre', () => {
      const small = createEdgeDetector()
      for (const value of [0, 0.07, 0.14, 0.07]) small(value)
      expect(navigator.vibrate).not.toHaveBeenCalled()
      const larger = createEdgeDetector()
      for (const value of [0, 0.1, 0.2, 0.1]) larger(value)
      expect(navigator.vibrate).toHaveBeenCalledTimes(1)
    })

    it('pulses on negative edge too', () => {
      const detect = createEdgeDetector()
      detect(-0.7)
      detect(-0.8)
      detect(-0.95) // negative edge
      detect(-0.90) // reversal
      expect(navigator.vibrate).toHaveBeenCalledWith(15)
    })

    it('can pulse multiple times on multiple reversals', () => {
      const detect = createEdgeDetector()
      // First edge
      detect(0.8)
      detect(0.95)
      detect(0.90)
      expect(navigator.vibrate).toHaveBeenCalledTimes(1)

      // Move to opposite edge
      detect(0.5)
      detect(0)
      detect(-0.8)
      detect(-0.95)
      detect(-0.88)
      expect(navigator.vibrate).toHaveBeenCalledTimes(2)
    })

    it('pulses once per side at the EMDR amplitude of 0.75', () => {
      const detect = createEdgeDetector()
      const sides: number[] = []
      for (let frame = 0; frame <= 60 * 10; frame++) {
        const before = vi.mocked(navigator.vibrate).mock.calls.length
        const value = 0.75 * Math.sin(frame / 60 * Math.PI * 2)
        detect(value)
        if (vi.mocked(navigator.vibrate).mock.calls.length > before) sides.push(Math.sign(value))
      }
      expect(sides).toEqual(Array.from({ length: 20 }, (_, i) => i % 2 ? -1 : 1))
    })

    it('reports the turn within two frames of the peak', () => {
      const detect = createEdgeDetector()
      const peak = 15 // a quarter of a one-second cycle at 60 fps
      for (let frame = 0; frame <= peak; frame++) detect(0.75 * Math.sin(frame / 60 * Math.PI * 2))
      expect(navigator.vibrate).not.toHaveBeenCalled()
      for (let frame = peak + 1; frame <= peak + 2; frame++) detect(0.75 * Math.sin(frame / 60 * Math.PI * 2))
      expect(navigator.vibrate).toHaveBeenCalledTimes(1)
    })

    it('treats jitter at the edge as one turn and stays silent at a stop', () => {
      const detect = createEdgeDetector()
      for (const value of [0, 0.4, 0.75, 0.74, 0.75, 0.73, 0.745, 0.7]) detect(value)
      expect(navigator.vibrate).toHaveBeenCalledTimes(1)
      for (let i = 0; i < 100; i++) detect(0.7)
      expect(navigator.vibrate).toHaveBeenCalledTimes(1)
    })

    it('ignores a broken sample', () => {
      const detect = createEdgeDetector()
      for (const value of [0, 0.5, NaN, 0.75, NaN, 0.6]) detect(value)
      expect(navigator.vibrate).toHaveBeenCalledTimes(1)
    })

    // The real trajectories, including the biased vertical ones and the smallest scale.
    const moving = allPatterns.filter(pattern => pattern.trajectory !== 'fixation')
    const screens = [[390, 844], [844, 390], [1440, 900]] as const

    function mainAxis(pattern: PatternConfig, cycle: number, width: number, height: number, scale: number) {
      const point = motionPoint(pattern, cycle, width, height, practiceScale(pattern, scale), 18, Infinity)
      return pattern.trajectory === 'vertical' ? point.y / height * 2 - 1 : point.x / width * 2 - 1
    }

    it.each(moving.map(pattern => [pattern.id, pattern] as const))('%s: two pulses per cycle at any size', (_, pattern) => {
      for (const [width, height] of screens) {
        for (const scale of [0.3, 1, 3]) {
          const detect = createEdgeDetector()
          const frames = Math.round(pattern.cycleDuration! / (1000 / 60))
          const run = (from: number, to: number) => {
            for (let frame = from; frame < to; frame++) detect(mainAxis(pattern, frame % frames / frames, width, height, scale))
          }
          run(0, frames) // the first cycle may start at an edge
          vi.mocked(navigator.vibrate).mockClear()
          run(frames, frames * 6)
          expect(navigator.vibrate, `${width}x${height} at ${scale}`).toHaveBeenCalledTimes(10)
        }
      }
    })
  })
})
