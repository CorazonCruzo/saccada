import { TriangleAlert } from 'lucide-react'
import { useTranslation } from '@/shared/lib/i18n'

/** Migraine, motion sickness, striped backgrounds: what to turn down before starting. */
export function SensitivityNotice({ open = false }: { open?: boolean }) {
  const { t } = useTranslation()
  return (
    <details open={open}>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-turmeric">
        <TriangleAlert size={16} />{t.preSession.sensitivityWarning}
      </summary>
      <p className="pb-3 text-sm leading-relaxed text-text-muted">{t.preSession.sensitivityDetails}</p>
    </details>
  )
}
