import { describe, expect, it } from 'vitest'
import { paintCandle } from './drawCandle'
import { flameVisibility } from './drawFlame'

function frame(width = 60): ImageData {
  const height = width * 1.7
  return { width, height, data: new Uint8ClampedArray(width * height * 4), colorSpace: 'srgb' }
}

describe('Trataka flame', () => {
  it('keeps the blue foot centred and the heart luminous at both resolutions', () => {
    for (const width of [60, 160]) {
      const image = frame(width)
      const { data, height } = image
      const base = 4 * (height - 6) * width
      for (const time of [0, .7, 1.8, 3, 4.2, 9, 10, 15, 20, 27, 34, 45, 50]) {
        paintCandle(image, time)
        let weight = 0, moment = 0
        for (let i = 0; i < width; i++) {
          const alpha = data[base + i * 4 + 3]
          weight += alpha
          moment += alpha * (i + .5)
        }
        expect(Math.abs(moment / weight - width / 2)).toBeLessThan(1.5)
        let blue = 0, white = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 70) continue
          if (data[i + 2] > data[i] + 50 && data[i + 3] < 245) blue++
          if (data[i] > 240 && data[i + 1] > 220 && data[i + 2] > 135) white++
        }
        expect(blue).toBeGreaterThan(10)
        expect(white).toBeGreaterThan(10)
      }
    }
  })

  it('keeps the drifting tip in the frame throughout a five-minute practice', () => {
    const image = frame(40)
    const { data, width } = image
    const heights: number[] = [], tips: number[] = []
    for (let t = 0; t < 300; t += .5) {
      paintCandle(image, t)
      const first = data.findIndex((n, i) => i % 4 === 3 && n > 45)
      expect(first).toBeGreaterThan(4 * width)
      heights.push(Math.floor(first / (4 * width)))
      tips.push(Math.floor(first / 4) % width)
      for (let i = 3; i < data.length; i += 4 * width) {
        if (data[i] || data[i + 4 * (width - 1)]) throw new Error(`Clipped flame at ${t}s`)
      }
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(10)
    expect(Math.max(...tips) - Math.min(...tips)).toBeGreaterThan(10)
  })

  it('fades without a jump in emitted light and clears the reused frame at the bell', () => {
    const image = frame()
    const { data } = image
    let previous = 0, peak = 0
    for (let i = 0; i <= 240; i++) {
      const open = i <= 120
      const t = i / 60
      paintCandle(image, t, flameVisibility(1000 * (open ? t : t - 2), !open))
      let light = 0
      for (let j = 0; j < data.length; j += 4) light += data[j + 1] * data[j + 3]
      peak = Math.max(light, peak)
      expect(Math.abs(light - previous)).toBeLessThan(60 * 102 * 255 * 255 * .025)
      previous = light
    }
    expect(peak).toBeGreaterThan(0)
    expect(data.some(Boolean)).toBe(false)
  })
})
