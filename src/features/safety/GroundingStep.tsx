import type { ReactNode } from 'react'
import { Button } from '@/shared/ui/button'
import type { SafetyCopy } from './copy'
import { GroundingList } from './GroundingList'
import { StepHeading } from './StepHeading'

export function GroundingStep({ copy, onCalmer, children }: { copy: SafetyCopy; onCalmer: () => void; children?: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-md">
      <StepHeading>{copy.grounding.title}</StepHeading>
      <div className="mt-7"><GroundingList copy={copy} /></div>
      <Button className="mt-8 h-14 w-full text-base" onClick={onCalmer}>{copy.grounding.calmer}</Button>
      <p className="mt-6 text-sm leading-relaxed text-text-muted">{copy.grounding.help}</p>
      {children}
    </section>
  )
}
