import { describe, it, expect, vi } from 'vitest'
import { drawFlame, fitFlameScale, flameVisibility, paintFlame as renderFlame } from './drawFlame'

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

describe.each([false, true])('paintFlame (flowing %s)', flowing => {
  const paintFlame = (frame: ImageData, time: number) => renderFlame(frame, time, 1, flowing)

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

  it('moves the inner shadow across the flame without abrupt changes in total light', () => {
    const frame = makeFrame()
    const { data, width, height } = frame
    const contrasts: number[] = []
    let previous = 0
    for (let i = 0; i < 96; i++) {
      paintFlame(frame, i / 30)
      let total = 0
      let balance = 0
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const j = 4 * (y * width + x)
          const value = data[j + 1] * data[j + 3] / 255
          total += value
          if (y === height - 44 && Math.abs(x + .5 - width / 2) < 18) {
            balance += x < width / 2 ? value : -value
          }
        }
      }
      contrasts.push(balance / 18)
      if (previous) expect(Math.abs(total / previous - 1)).toBeLessThan(.05)
      previous = total
    }
    expect(Math.min(...contrasts)).toBeLessThan(-20)
    expect(Math.max(...contrasts)).toBeGreaterThan(20)
  })

  it('varies the taper and height without clipping the tip or moving the base', () => {
    const frame = makeFrame()
    const heights: number[] = []
    const tipWidths: number[] = []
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
      // Measure at a constant fraction of the visible height so that
      // stretching or swaying a fixed silhouette cannot pass on its own.
      const row = top + Math.round((bottom - top) * .1)
      let width = 0
      for (let x = 0; x < frame.width; x++) {
        if (frame.data[4 * (row * frame.width + x) + 3] >= 128) width++
      }
      tipWidths.push(width)
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(12)
    expect(Math.max(...tipWidths)).toBeGreaterThan(2 * Math.min(...tipWidths))
  })
})

describe.each([false, true])('flameVisibility (flowing %s)', flowing => {
  const paintFlame = (frame: ImageData, time: number, visibility: number) => renderFlame(frame, time, visibility, flowing)

  it('lets the tip recede before the foot and leaves no residual pixels', () => {
    const frame = makeFrame()
    const alpha = (row: number) => frame.data[4 * (row * frame.width + frame.width / 2) + 3]
    paintFlame(frame, 2.3, 1)
    expect(alpha(130)).toBeGreaterThan(0)
    paintFlame(frame, 2.3, .35)
    expect(alpha(130)).toBe(0)
    expect(alpha(frame.height - 16)).toBeGreaterThan(80)
    paintFlame(frame, 2.3, 0)
    expect(frame.data.some(Boolean)).toBe(false)
  })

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

it('keeps the split tip inside the texture during strong drafts', () => {
  const frame = makeFrame()
  for (const t of [19.3, 20.6, 26.9, 89.85, 89.875, 89.9]) {
    renderFlame(frame, t, 1, true)
    let edge = 0
    for (let row = 0; row < frame.height; row++) {
      const start = row * frame.width
      edge = Math.max(edge, frame.data[start * 4 + 3], frame.data[(start + frame.width) * 4 - 1])
    }
    expect(edge).toBeLessThan(4)
  }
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
