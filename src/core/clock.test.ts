import { describe, expect, it } from 'vitest'
import { createFrameStats, recordFrameDelta, summarizeFrameStats } from './clock'

function summary(deltas: number[]) {
  const stats = createFrameStats()
  for (const delta of deltas) recordFrameDelta(stats, delta)
  return summarizeFrameStats(stats)
}

describe('frame stats', () => {
  it('is all zeros before the first frame', () => {
    expect(summary([])).toEqual({ p95Ms: 0, over33MsRatio: 0, sampleCount: 0, gapCount: 0, longestGapMs: 0 })
  })

  it('takes the nearest-rank 95th percentile in any order', () => {
    const oneToHundred = Array.from({ length: 100 }, (_, i) => i + 1)
    expect(summary(oneToHundred).p95Ms).toBe(95)
    expect(summary([...oneToHundred].reverse()).p95Ms).toBe(95)
    expect(summary([16]).p95Ms).toBe(16)
    // 19 of 20 frames are fast: the 95th percentile is still a fast one.
    expect(summary([...Array<number>(19).fill(16), 100]).p95Ms).toBe(16)
    expect(summary([...Array<number>(18).fill(16), 100, 100]).p95Ms).toBe(100)
  })

  it('counts only frames strictly longer than 33 ms as slow', () => {
    expect(summary([16, 33, 33.1, 50]).over33MsRatio).toBe(0.5)
  })

  it('reports gaps over 250 ms separately and keeps them out of the numbers', () => {
    const smooth = Array<number>(99).fill(16)
    expect(summary([...smooth, 250.1, 9000])).toEqual({
      p95Ms: 16, over33MsRatio: 0, sampleCount: 99, gapCount: 2, longestGapMs: 9000,
    })
    // Exactly 250 ms is still a very slow frame, not a gap.
    expect(summary([250])).toEqual({ p95Ms: 250, over33MsRatio: 1, sampleCount: 1, gapCount: 0, longestGapMs: 0 })
  })

  it('ignores clock errors', () => {
    expect(summary([0, -5, NaN, Infinity, 16])).toMatchObject({ sampleCount: 1, gapCount: 0, p95Ms: 16 })
  })

  it('accumulates in place, and reading the summary does not disturb it', () => {
    const stats = createFrameStats()
    expect(recordFrameDelta(stats, 40)).toBe(stats)
    recordFrameDelta(stats, 10)
    summarizeFrameStats(stats)
    expect(stats.deltas).toEqual([40, 10])
    expect(summarizeFrameStats(stats)).toEqual(summarizeFrameStats(stats))
  })
})
