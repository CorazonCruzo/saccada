import { useEffect } from 'react'
import { create } from 'zustand'
import { CURRENT_CONSENT_VERSION, createConsentAcceptance, needsConsent, type ConsentAcceptance } from '@/core'
import { deleteConsent, formatLocalIso, loadConsent, saveConsent } from '@/features/lab'

/** One consent for the whole app. `undefined` until it has been read for the first time. */
const useConsentStore = create<{ acceptance?: ConsentAcceptance | null }>(() => ({}))

/** Accepted, but the device refused to store it: valid until the page is closed. */
let unsaved: ConsentAcceptance | null = null

export async function refreshConsent(): Promise<ConsentAcceptance | null> {
  const acceptance = await loadConsent().then(
    saved => unsaved ?? saved ?? null,
    () => useConsentStore.getState().acceptance ?? null,
  )
  useConsentStore.setState({ acceptance })
  return acceptance
}

/** Takes effect at once. Rejects if it could not be stored. */
export async function storeConsent(acceptance: ConsentAcceptance): Promise<void> {
  unsaved = acceptance
  useConsentStore.setState({ acceptance })
  await saveConsent(acceptance)
  unsaved = null
}

/** Returns false, and changes nothing, without the age confirmation. */
export function acceptConsent(age18Confirmed: boolean): boolean {
  const acceptance = createConsentAcceptance(CURRENT_CONSENT_VERSION, formatLocalIso(new Date()), age18Confirmed)
  if (needsConsent(acceptance)) return false
  storeConsent(acceptance).catch(error => console.error('[Saccada] Failed to save the consent:', error))
  return true
}

export async function resetConsent(): Promise<void> {
  unsaved = null
  await deleteConsent()
  useConsentStore.setState({ acceptance: null })
}

export function useConsent() {
  const acceptance = useConsentStore(state => state.acceptance)
  useEffect(() => { void refreshConsent() }, [])
  return { acceptance, loading: acceptance === undefined, accepted: !needsConsent(acceptance) }
}
