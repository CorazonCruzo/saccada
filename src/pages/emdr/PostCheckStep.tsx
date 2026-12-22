import { useState } from 'react'
import { LAB_EFFECT_KINDS, isWorsening, type EmdrSessionState, type LabEffect, type LabEffectKind, type LaterCheckDelay } from '@/core'
import { Button } from '@/shared/ui/button'
import type { EmdrCopy } from './copy'
import { ChangeScale, Choices, DistressScale } from './Scale'
import type { Answers, PostCheck } from './sessionController'
import { StepHeading } from './StepHeading'

const SEVERITIES = [1, 2, 3] as const

interface PostCheckStepProps {
  copy: EmdrCopy
  session: EmdrSessionState
  onSave: (check: PostCheck) => void
}

export function PostCheckStep({ copy, session, onSave }: PostCheckStepProps) {
  const { post } = copy
  const [answers, setAnswers] = useState<Answers>({ distress: null, change: null })
  const [effects, setEffects] = useState<LabEffect[]>([])
  const [note, setNote] = useState('')
  const [later, setLater] = useState<LaterCheckDelay | 'none'>('none')
  const worse = isWorsening(session.beforeDistress, answers.distress, answers.change)

  function toggleEffect(kind: LabEffectKind, severity: LabEffect['severity']) {
    setEffects(list => {
      const others = list.filter(effect => effect.kind !== kind)
      const same = list.some(effect => effect.kind === kind && effect.severity === severity)
      return same ? others : [...others, { kind, severity }]
    })
  }

  function save({ distress, change }: Answers) {
    onSave({ distress, change, effects: worse ? effects : [], note, later: later === 'none' ? null : later, reminder: copy.reminder })
  }

  return (
    <section>
      <StepHeading>{post.title}</StepHeading>
      <div className="mt-6 space-y-8">
        <div>
          <p className="mb-3 text-[15px] text-text-bright">{copy.distressAfter}</p>
          <DistressScale copy={copy} label={copy.distressAfter} value={answers.distress}
            onSelect={distress => setAnswers({ ...answers, distress })} />
        </div>
        <div>
          <p className="mb-3 text-[15px] text-text-bright">{copy.changeQuestion}</p>
          <ChangeScale copy={copy} value={answers.change} onSelect={change => setAnswers({ ...answers, change })} />
        </div>

        {worse && (
          <fieldset>
            <legend className="text-[15px] text-text-bright">{post.effects}</legend>
            <p className="mt-1 text-[13px] text-text-muted">{post.effectsHint}</p>
            <ul className="mt-3 space-y-3">
              {LAB_EFFECT_KINDS.map(kind => (
                <li key={kind} className="grid items-center gap-x-4 gap-y-1.5 sm:grid-cols-[1fr_auto]">
                  <span className="text-sm text-text-bright">{copy.effects[kind]}</span>
                  <Choices label={copy.effects[kind]} className="grid-cols-3 sm:w-72"
                    value={effects.find(effect => effect.kind === kind)?.severity ?? null}
                    options={SEVERITIES.map(value => ({ value, text: post.severity[value], label: `${copy.effects[kind]}: ${post.severity[value]}` }))}
                    onSelect={severity => toggleEffect(kind, severity)} />
                </li>
              ))}
            </ul>
          </fieldset>
        )}

        <label className="block text-[15px] text-text-bright">
          {post.note}
          <textarea rows={3} value={note} onChange={event => setNote(event.target.value)} aria-describedby="emdr-note-hint"
            className="mt-2 block w-full resize-y rounded-md border border-input bg-bg-mid p-3 text-base text-text-bright focus:border-gold focus:outline-none" />
          <span id="emdr-note-hint" className="mt-2 block text-[13px] text-text-muted">{post.noteHint}</span>
        </label>

        <div>
          <p className="mb-3 text-[15px] text-text-bright">{post.later}</p>
          <Choices label={post.later} value={later} onSelect={setLater} className="grid-cols-1 min-[380px]:grid-cols-3 [&>button]:text-[13px]"
            options={(['none', 'next_day', '1h'] as const).map(value => ({ value, text: post.laterChoices[value] }))} />
          {later !== 'none' && <p className="mt-2 text-[13px] text-text-muted">{post.laterHint}</p>}
        </div>
      </div>

      <div className="mt-8 grid gap-3">
        <Button className="h-14 text-base" onClick={() => save(answers)}>{post.save}</Button>
        <Button variant="ghost" className="h-12" onClick={() => save({ distress: null, change: null })}>{post.skip}</Button>
      </div>
    </section>
  )
}
