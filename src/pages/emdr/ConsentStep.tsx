import { useState } from 'react'
import { Button } from '@/shared/ui/button'
import type { EmdrCopy } from './copy'
import { GroundingList } from './GroundingList'
import { StepHeading } from './StepHeading'

export function ConsentStep({ copy, onAccept }: { copy: EmdrCopy; onAccept: (age18Confirmed: boolean) => void }) {
  const [adult, setAdult] = useState(false)
  const { consent } = copy
  return (
    <section>
      <StepHeading>{consent.title}</StepHeading>
      <div className="mt-5 space-y-3 text-[15px] leading-relaxed text-text-bright">
        {consent.paragraphs.map(text => <p key={text}>{text}</p>)}
      </div>

      <details className="mt-5 border-y border-border-ornament py-1 text-[15px] leading-relaxed">
        <summary className="flex min-h-11 cursor-pointer items-center text-gold">{consent.more}</summary>
        <div className="space-y-5 pb-4">
          <div>
            <h3 className="font-semibold text-text-bright">{consent.stopTitle}</h3>
            <p className="mt-1 text-text-muted">{consent.stop}</p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-text-bright">{consent.groundingTitle}</h3>
            <GroundingList copy={copy} />
          </div>
          <div>
            <h3 className="font-semibold text-text-bright">{consent.dataTitle}</h3>
            <p className="mt-1 text-text-muted">{consent.data}</p>
          </div>
          <p className="text-text-bright">{consent.crisis}</p>
        </div>
      </details>

      <label className="mt-5 flex min-h-12 cursor-pointer items-center gap-3 text-[15px] text-text-bright">
        <input type="checkbox" className="size-5 shrink-0 accent-turmeric" checked={adult} onChange={event => setAdult(event.target.checked)} />
        {consent.age}
      </label>
      <Button className="mt-3 h-13 w-full text-base" disabled={!adult} onClick={() => onAccept(adult)}>{consent.accept}</Button>
    </section>
  )
}
