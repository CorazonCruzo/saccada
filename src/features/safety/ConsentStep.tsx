import { useState } from 'react'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import { SensitivityNotice } from '@/shared/ui/sensitivity-notice'
import { ConsentText } from './ConsentText'
import { getSafetyCopy } from './copy'
import { StepHeading } from './StepHeading'

/** Asked once before the first practice of any kind, and again when the version changes. */
export function ConsentStep({ onAccept }: { onAccept: (age18Confirmed: boolean) => void }) {
  const { locale } = useTranslation()
  const { copy, lang } = getSafetyCopy(locale)
  const [adult, setAdult] = useState(false)
  const { consent } = copy
  return (
    <section lang={lang}>
      <StepHeading>{consent.title}</StepHeading>
      <ConsentText copy={copy} />
      {/* Translated into every language, so it is open where the consent itself is not. */}
      <div lang={locale} className="border-b border-border-ornament"><SensitivityNotice open={lang !== locale} /></div>
      <label className="mt-5 flex min-h-12 cursor-pointer items-center gap-3 text-[15px] text-text-bright">
        <input type="checkbox" className="size-5 shrink-0 accent-turmeric" checked={adult} onChange={event => setAdult(event.target.checked)} />
        {consent.age}
      </label>
      <Button className="mt-3 h-13 w-full text-base" disabled={!adult} onClick={() => onAccept(adult)}>{consent.accept}</Button>
    </section>
  )
}
