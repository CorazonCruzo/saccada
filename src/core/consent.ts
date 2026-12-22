import type { ConsentAcceptance } from './types'
import { assertIsoTimestamp, isIsoTimestamp } from './validation'

/** Change it whenever the meaning of the text changes: everyone is asked again. */
export const CURRENT_CONSENT_VERSION = '2026-12-v1'

/** Anything short of a complete acceptance of this very version counts as no consent. */
export function needsConsent(
  saved: ConsentAcceptance | null | undefined,
  currentVersion: string = CURRENT_CONSENT_VERSION,
): boolean {
  return !saved || saved.version !== currentVersion || saved.age18Confirmed !== true || !isIsoTimestamp(saved.acceptedAt)
}

/** Stores the answer as given. Without the age confirmation needsConsent() still returns true. */
export function createConsentAcceptance(version: string, acceptedAtIso: string, age18Confirmed: boolean): ConsentAcceptance {
  if (!version) throw new RangeError('version must not be empty')
  assertIsoTimestamp(acceptedAtIso, 'acceptedAt')
  return { version, acceptedAt: acceptedAtIso, age18Confirmed }
}
