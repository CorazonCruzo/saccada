import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from '@/shared/lib/i18n'

export function PageHeading({ title }: { title: string }) {
  const { t } = useTranslation()
  return (
    <header className="flex items-center justify-between gap-3">
      <h1 className="font-display text-3xl text-text-bright sm:text-4xl">{title}</h1>
      <Link to="/" className="flex min-h-11 shrink-0 items-center gap-2 text-sm text-text-muted hover:text-gold">
        <ArrowLeft size={17} />{t.common.back}
      </Link>
    </header>
  )
}
