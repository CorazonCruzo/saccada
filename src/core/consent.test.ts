import { describe, expect, it } from 'vitest'
import { CURRENT_CONSENT_VERSION, createConsentAcceptance, needsConsent } from './consent'
import type { ConsentAcceptance } from './types'

const acceptedAt = '2026-12-22T10:00:00.000Z'
const accepted = createConsentAcceptance(CURRENT_CONSENT_VERSION, acceptedAt, true)

describe('consent', () => {
  it('is asked once per version', () => {
    expect(CURRENT_CONSENT_VERSION).toBe('2026-12-v1')
    expect(accepted).toEqual({ version: '2026-12-v1', acceptedAt, age18Confirmed: true })
    expect(needsConsent(accepted, CURRENT_CONSENT_VERSION)).toBe(false)
    expect(needsConsent(accepted)).toBe(false)
    expect(needsConsent(accepted, '2027-03-v2')).toBe(true)
  })

  it('is asked when there is none', () => {
    expect(needsConsent(null)).toBe(true)
    expect(needsConsent(undefined)).toBe(true)
  })

  it('does not count without the age confirmation', () => {
    expect(needsConsent(createConsentAcceptance(CURRENT_CONSENT_VERSION, acceptedAt, false))).toBe(true)
  })

  it.each([
    {}, { ...accepted, age18Confirmed: 'true' }, { ...accepted, acceptedAt: '' }, { ...accepted, acceptedAt: 1766397600000 },
    { ...accepted, version: undefined },
  ])('does not trust damaged storage: %j', saved => {
    expect(needsConsent(saved as unknown as ConsentAcceptance)).toBe(true)
  })

  it('needs a version and a real moment', () => {
    expect(() => createConsentAcceptance('', acceptedAt, true)).toThrow(RangeError)
    for (const moment of ['', 'yesterday', '2026-12-22', '2026-12-22T10:00:00', '2026-13-22T10:00:00Z']) {
      expect(() => createConsentAcceptance('v1', moment, true), moment).toThrow(RangeError)
    }
    expect(createConsentAcceptance('v1', '2026-12-22T13:00:00+03:00', true).acceptedAt).toBe('2026-12-22T13:00:00+03:00')
  })
})
