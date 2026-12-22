import { describe, expect, it } from 'vitest'
import { allPatterns, alokita, avalokita, emdrClassic, nimilita, pralokita } from '@/entities/pattern'
import { binduOpacity, motionPoint, practiceScale } from './motion'

describe('binduOpacity', () => {
  it('fades out from the already dimmed dot in Nimilita', () => {
    expect(binduOpacity(nimilita, 2, 0, 60_000)).toBeCloseTo(.35)
    expect(binduOpacity(nimilita, 2, 450, 60_450)).toBeCloseTo(.25)
    expect(binduOpacity(nimilita, 2, 900, 60_900)).toBeCloseTo(.15)
  })

  it('fades back in only when returning from closed eyes', () => {
    expect(binduOpacity(avalokita, 0, 0, 0)).toBe(1)
    expect(binduOpacity(avalokita, 0, 0, 120_000)).toBeCloseTo(.15)
    expect(binduOpacity(avalokita, 0, 900, 120_900)).toBe(1)
  })
})

describe('motionPoint', () => {
  it.each(allPatterns.filter(p => p.cycleDuration))('keeps $id inside the canvas throughout each orbit', pattern => {
    for (const [width, height] of [[144, 156], [320, 640], [844, 390], [680, 310], [1512, 1037]]) {
      for (const zoom of [.3, 1, 3]) {
        const scale = practiceScale(pattern, zoom)
        const margin = 18 * Math.max(.85, Math.min(width, height) / 700 * scale)
        let minInset = Infinity
        for (let i = 0; i < 120; i++) {
          const { x, y } = motionPoint(pattern, i / 120, width, height, scale, margin, 500)
          minInset = Math.min(minInset, x, y, width - x, height - y)
        }
        expect(minInset).toBeGreaterThanOrEqual(margin - .001)
      }
    }
  })

  it('preserves a circular path on a wide display', () => {
    const point = (t: number) => motionPoint(alokita, t, 1140, 340, 1.5, 18, 600)
    expect(point(0).x - 570).toBeCloseTo(point(.25).y - 170)
  })

  it('keeps moving near the edge instead of clipping the peaks', () => {
    const point = (t: number) => motionPoint(emdrClassic, t, 390, 844, 4.5, 40, 600)
    expect(point(.24).x).toBeLessThan(point(.25).x)
    expect(point(.25).x).toBeCloseTo(350)
  })

  it('meets the centre at fixation even for an off-centre cycle start', () => {
    const point = (ms: number) => motionPoint(pralokita, 0, 400, 800, 1.5, 20, ms)
    expect(point(0)).toEqual({ x: 200, y: 400 })
    expect(point(210).x).toBeCloseTo((200 + point(420).x) / 2)
  })
})
