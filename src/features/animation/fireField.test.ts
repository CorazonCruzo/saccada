import { describe, expect, it } from 'vitest'
import { paintFire } from './fireField'

const n = 81
const middle = (n * n - 1) * 2
function frame(): ImageData {
  return { width: n, height: n, data: new Uint8ClampedArray(n * n * 4), colorSpace: 'srgb' }
}

describe('Trataka light', () => {
  it.each(['sun', 'helios'] as const)('%s keeps a fixed centre in the changing light', style => {
    const img = frame()
    paintFire(img, style, 0)
    const start = img.data.slice()
    for (const time of [.5, 12, 34, 119, 233, 300]) {
      paintFire(img, style, time)
      expect(img.data.slice(middle, middle + 4)).toEqual(start.slice(middle, middle + 4))
      expect(img.data[middle + 1]).toBe(255)
      expect(img.data.some((c, i) => Math.abs(c - start[i]) > 100)).toBe(true)
    }
  })

  it.each(['sun', 'helios', 'bonfire', 'spire', 'corona'] as const)('%s fills the buffer with no hard edge', style => {
    const img = frame()
    for (const time of [0, 1, 2.5, 4, 30, 60, 150, 299]) {
      img.data.fill(255)
      paintFire(img, style, time)
      const alpha = img.data.filter((_, i) => i % 4 === 3)
      const edge = alpha.filter((_, i) => i < n || i >= n * (n - 1) || i % n === 0 || i % n === n - 1)
      expect(Math.max(...edge)).toBe(0)
      expect(Math.max(...alpha)).toBeGreaterThan(240)
    }
  })

  it.each(['sun', 'helios'] as const)('%s restores its currents after a pause or a style change', style => {
    const img = frame()
    paintFire(img, style, 15)
    const paused = img.data.slice()
    paintFire(img, style, 15.5)
    // The prominence above the limb moves independently of the fixed centre.
    const band = n * 4 * 15
    expect(img.data.slice(0, band)).not.toEqual(paused.slice(0, band))
    paintFire(img, style === 'sun' ? 'helios' : 'sun', 18)
    paintFire(img, style, 15)
    expect(img.data).toEqual(paused)
    const preview = frame()
    paintFire(preview, style, 15)
    expect(preview.data).toEqual(paused)
  })

  it('loops the corona seamlessly without painting over the bindu', () => {
    const img = frame()
    paintFire(img, 'corona', 0)
    const start = img.data.slice()
    expect(start[middle + 3]).toBe(0)
    paintFire(img, 'corona', Math.PI)
    expect(img.data.some((c, i) => c !== start[i])).toBe(true)
    paintFire(img, 'corona', 2 * Math.PI)
    expect(img.data.every((c, i) => c === start[i])).toBe(true)
  })
})
