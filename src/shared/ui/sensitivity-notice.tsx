import { TriangleAlert } from 'lucide-react'
import { useSessionStore } from '@/entities/session'
import { useTranslation } from '@/shared/lib/i18n'

export function SensitivityNotice() {
  const { t } = useTranslation()
  const { sensitivityDismissed, setSensitivityDismissed } = useSessionStore()
  return (
    <section className="rounded-2xl border border-gold/30 bg-gold/5 px-4 pt-4">
      <h3 className="flex items-center gap-2 text-sm font-bold text-turmeric">
        <TriangleAlert size={17} />{t.preSession.sensitivityWarning}
      </h3>
      <p className="mt-2 text-sm leading-relaxed">{t.preSession.sensitivityDetails}</p>
      <label className="flex min-h-12 cursor-pointer items-center gap-2 text-xs text-text-muted">
        <input type="checkbox" className="size-4 accent-turmeric" checked={sensitivityDismissed}
          onChange={e => setSensitivityDismissed(e.target.checked)} />
        {t.preSession.dontShowAgain}
      </label>
    </section>
  )
}
