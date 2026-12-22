import { useState } from 'react'
import { isWorsening, upsertCheck, type LabCheck, type LabRecord } from '@/core'
import { formatLocalIso, updateLabRecord } from '@/features/lab'
import { ChangeScale, DistressScale } from '@/features/safety'
import { cancelLabReminder } from '@/platform'
import { Button } from '@/shared/ui/button'
import type { EmdrCopy } from './copy'
import type { Answers } from './sessionController'

interface LaterCheckCardProps {
  copy: EmdrCopy
  lang: string
  record: LabRecord
  onClose: () => void
  onSaveFailed: () => void
}

/** The question asked an hour or a day later. Every touch is saved at once, so one is enough. */
export function LaterCheckCard({ copy, lang, record, onClose, onSaveFailed }: LaterCheckCardProps) {
  const [answers, setAnswers] = useState<Answers>({ distress: null, change: null })
  const pending = record.checks.find(({ moment, outcome }) => moment === 'later' && outcome === 'pending')
  const before = record.checks.find(({ moment }) => moment === 'before')?.distress
  const answered = answers.distress !== null || answers.change !== null
  if (!pending) return null

  function store(check: Partial<LabCheck>) {
    const { moment, delay, dueAt } = pending!
    updateLabRecord(record.id, stored => upsertCheck(stored, { moment, delay, dueAt, outcome: 'skipped', ...check })).catch(onSaveFailed)
    void cancelLabReminder(record.id)
  }

  function answer(change: Partial<Answers>) {
    const next = { ...answers, ...change }
    setAnswers(next)
    store({
      outcome: 'answered', answeredAt: formatLocalIso(new Date()), distress: next.distress ?? undefined, change: next.change ?? undefined,
    })
  }

  return (
    <section aria-labelledby="emdr-later" className="mt-6 rounded-md border border-gold/40 bg-bg-mid p-4 sm:p-5">
      <h2 id="emdr-later" className="font-display text-xl text-balance text-text-bright">{copy.later.title}</h2>
      <p className="mt-1 text-[13px] text-text-muted">
        {copy.later.practice(new Date(record.startedAt).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }))}
      </p>
      <div className="mt-5 space-y-6">
        <div>
          <p className="mb-3 text-[15px] text-text-bright">{copy.distressNow}</p>
          <DistressScale copy={copy} label={copy.distressNow} value={answers.distress} onSelect={distress => answer({ distress })} />
        </div>
        <div>
          <p className="mb-3 text-[15px] text-text-bright">{copy.changeQuestion}</p>
          <ChangeScale copy={copy} value={answers.change} onSelect={change => answer({ change })} />
        </div>
      </div>
      {isWorsening(before, answers.distress, answers.change) && (
        <p role="alert" className="mt-5 text-[15px] leading-relaxed text-text-bright">{copy.later.worse}</p>
      )}
      <div className="mt-5 flex items-center gap-4">
        {answered
          ? <><Button className="h-12 px-6" onClick={onClose}>{copy.later.done}</Button><span role="status" className="text-sm text-text-muted">{copy.later.saved}</span></>
          : <Button variant="outline" className="h-12 px-6" onClick={() => { store({}); onClose() }}>{copy.skip}</Button>}
      </div>
    </section>
  )
}
