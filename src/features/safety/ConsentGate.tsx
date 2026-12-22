import type { ReactNode } from 'react'
import { useSessionStore } from '@/entities/session'
import { useTranslation } from '@/shared/lib/i18n'
import { PageHeading } from '@/shared/ui/page-heading'
import { acceptConsent, useConsent } from './consentStore'
import { ConsentStep } from './ConsentStep'

/** Guards the pages where a practice runs, whatever link or bookmark led there. */
export function ConsentGate({ children }: { children: ReactNode }) {
  const { accepted, loading } = useConsent()
  const { tp } = useTranslation()
  const pattern = useSessionStore(state => state.selectedPattern)
  if (accepted) return children
  if (loading) return null
  return (
    <div className="library-layout">
      <main className="library-page">
        <div className="mx-auto w-full max-w-xl">
          <PageHeading title={tp(pattern.id).name} />
          <div className="mt-7"><ConsentStep onAccept={acceptConsent} /></div>
        </div>
      </main>
    </div>
  )
}
