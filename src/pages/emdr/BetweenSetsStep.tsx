import { useEffect, useState } from 'react'
import { canStartSet, suggestsGrounding, type EmdrSessionState } from '@/core'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'
import type { EmdrCopy } from './copy'
import { ChangeScale, DistressScale } from './Scale'
import type { Answers } from './sessionController'
import { StepHeading } from './StepHeading'

/**
 * A touch that stops a set can also produce a click a moment later, now over
 * the buttons of this screen. It must not start the next set.
 */
const GHOST_CLICK_MS = 600

interface BetweenSetsStepProps {
  copy: EmdrCopy
  session: EmdrSessionState
  onAnswer: (answers: Answers) => void
  onContinue: () => void
  onGround: () => void
  onFinish: () => void
}

export function BetweenSetsStep({ copy, session, onAnswer, onContinue, onGround, onFinish }: BetweenSetsStepProps) {
  const { between } = copy
  const set = session.sets.at(-1)
  const [answers, setAnswers] = useState<Answers>({ distress: null, change: null })
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), GHOST_CLICK_MS)
    return () => clearTimeout(timer)
  }, [])

  function answer(change: Partial<Answers>) {
    const next = { ...answers, ...change }
    setAnswers(next)
    onAnswer(next)
  }

  const worse = suggestsGrounding(session)
  return (
    <section className={cn('mx-auto max-w-md', !armed && 'pointer-events-none')}>
      <StepHeading>{between.title(session.sets.length)}</StepHeading>
      {set && (
        <p className="mt-3 text-[15px] leading-relaxed text-text-muted">
          <span className="tabular-nums">{between.passes(set.passesDone, set.params.passesPerSet)}.</span>{' '}
          {set.endedBy === 'user' && between.user}
          {set.endedBy === 'system' && between.system}
        </p>
      )}
      <p role="status" className="mt-5 text-lg text-text-bright">{worse ? between.worse : between.pause}</p>

      <div className="mt-6 grid gap-3">
        {canStartSet(session) && (
          <Button className="h-14 text-base" onClick={onContinue}>{between.next(session.sets.length + 1)}</Button>
        )}
        <Button variant={worse ? 'default' : 'outline'} className={worse ? 'h-14 text-base' : 'h-12'} onClick={onGround}>{between.ground}</Button>
        <Button variant="outline" className="h-12" onClick={onFinish}>{between.finish}</Button>
      </div>

      <details className="mt-7 border-y border-border-ornament py-1">
        <summary className="flex min-h-12 cursor-pointer items-center text-[15px] text-gold">{between.check}</summary>
        <div className="space-y-6 pt-2 pb-5">
          <div>
            <p className="mb-3 text-[15px] text-text-bright">{copy.distressNow}</p>
            <DistressScale copy={copy} label={copy.distressNow} value={answers.distress} onSelect={distress => answer({ distress })} />
          </div>
          <div>
            <p className="mb-3 text-[15px] text-text-bright">{copy.changeQuestion}</p>
            <ChangeScale copy={copy} value={answers.change} onSelect={change => answer({ change })} />
          </div>
        </div>
      </details>
    </section>
  )
}
