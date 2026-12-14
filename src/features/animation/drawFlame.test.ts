import { describe, it, expect, vi } from 'vitest'
import { drawFlame, fitFlameScale, flameVisibility, paintFlame } from './drawFlame'

function makeFrame(width = 160, height = 272): ImageData {
  return { width, height, data: new Uint8ClampedArray(width * height * 4), colorSpace: 'srgb' }
}

// Track the visible centre of a horizontal slice, including translucent edges.
function centerAt(frame: ImageData, row: number) {
  let moment = 0
  let mass = 0
  for (let x = 0; x < frame.width; x++) {
    const alpha = frame.data[4 * (row * frame.width + x) + 3]
    moment += alpha * (x + 0.5)
    mass += alpha
  }
  return moment / mass
}

describe('paintFlame', () => {
  it('reproduces a given instant without leaving traces of previous frames', () => {
    const frame = makeFrame()
    paintFlame(frame, 1)
    const original = frame.data.slice()
    paintFlame(frame, 2)
    expect(frame.data.some((byte, i) => byte !== original[i])).toBe(true)
    paintFlame(frame, 1)
    expect(frame.data.every((byte, i) => byte === original[i])).toBe(true)
  })

  it('keeps the foot anchored while the tip sways smoothly', () => {
    const frame = makeFrame()
    const tips: number[] = []
    for (let i = 0; i <= 90; i++) {
      paintFlame(frame, i / 60)
      expect(Math.abs(centerAt(frame, frame.height - 1) - frame.width / 2)).toBeLessThan(2)
      const tip = centerAt(frame, 93)
      if (i > 0) expect(Math.abs(tip - tips[i - 1])).toBeLessThan(4)
      tips.push(tip)
    }
    expect(Math.max(...tips) - Math.min(...tips)).toBeGreaterThan(10)
  })

  it('maintains a bright, warm focal point above a cooler base', () => {
    const frame = makeFrame()
    const pixel = (y: number) => 4 * (y * frame.width + frame.width / 2)
    const core = pixel(frame.height - 106)
    const base = pixel(frame.height - 19)
    for (const t of [0, 0.7, 1.8, 3, 4.2, 45]) {
      paintFlame(frame, t)
      expect(frame.data[core + 3]).toBe(255)
      expect(frame.data[core]).toBeGreaterThanOrEqual(frame.data[core + 2])
      expect(frame.data[core + 1]).toBeGreaterThan(220)
      expect(frame.data[base + 2]).toBeGreaterThan(frame.data[base])
    }
  })

  it('leaves room for the tip to move as the flame dims and flares, with a fixed base', () => {
    const frame = makeFrame()
    const heights: number[] = []
    for (let i = 0; i < 40; i++) {
      paintFlame(frame, i / 4)
      let top = frame.height
      let bottom = 0
      for (let j = 3; j < frame.data.length; j += 4) {
        if (frame.data[j] < 64) continue
        const row = Math.floor(j / (4 * frame.width))
        top = Math.min(top, row)
        bottom = row
      }
      heights.push(bottom - top)
      expect(top).toBeGreaterThan(0)
      expect(bottom).toBeGreaterThanOrEqual(frame.height - 2)
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(12)
  })
})

describe('flameVisibility', () => {
  it('fades out at the closing bell and rises gradually at the opening bell', () => {
    for (const closed of [true, false]) {
      expect(flameVisibility(0, closed)).toBe(closed ? 1 : 0)
      const mid = flameVisibility(850, closed)
      expect(mid).toBeGreaterThan(0.3)
      expect(mid).toBeLessThan(0.7)
      expect(flameVisibility(2000, closed)).toBe(closed ? 0 : 1)
    }
  })
})

describe('drawFlame', () => {
  it('keeps the lower rim slightly below the gaze point at every scale and phase', () => {
    const surface = {
      canvas: document.createElement('canvas'),
      createImageData: vi.fn(makeFrame),
      putImageData: vi.fn(),
    }
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(surface as unknown as CanvasRenderingContext2D)
    const ctx = {
      globalAlpha: 1, save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(),
      beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), drawImage: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    } as unknown as CanvasRenderingContext2D
    try {
      const previewScale = fitFlameScale(0.85, 80)
      drawFlame(ctx, 100, 80, 0, previewScale, 0.4)
      drawFlame(ctx, 600, 400, 1, 2)
      expect(surface.createImageData).toHaveBeenCalledTimes(1)
      expect(surface.putImageData).toHaveBeenCalledTimes(2)
      expect(ctx.drawImage).toHaveBeenCalledTimes(2)
      for (const [, x, y, width, height] of vi.mocked(ctx.drawImage).mock.calls) {
        expect(x + width / 2).toBe(0)
        expect(y + height).toBe(0)
        expect(height * previewScale).toBeLessThanOrEqual(80)
      }
      expect(ctx.translate).toHaveBeenCalledWith(100, 80 + 18 * previewScale)
      expect(ctx.translate).toHaveBeenCalledWith(600, 400 + 18 * 2)
      expect(ctx.scale).toHaveBeenCalledWith(previewScale, previewScale)
      expect(ctx.scale).toHaveBeenCalledWith(2, 2)
      expect(ctx.createRadialGradient).toHaveBeenCalled()
      expect(vi.mocked(ctx.restore).mock.calls.length).toBe(vi.mocked(ctx.save).mock.calls.length)
    } finally {
      spy.mockRestore()
    }
  })
})
