import { useState } from 'react'
import { exportLabRecordsJson, type LabCheck, type LabRecord } from '@/core'
import { deleteLabRecord, formatLocalIso } from '@/features/lab'
import { formatChange } from '@/features/safety'
import { cancelLabReminder, exportJsonFile } from '@/platform'
import { Button } from '@/shared/ui/button'
import type { EmdrCopy } from './copy'

interface LabNotesProps {
  copy: EmdrCopy
  lang: string
  records: LabRecord[]
}

export function LabNotes({ copy, lang, records }: LabNotesProps) {
  const { notes } = copy
  const [includeNotes, setIncludeNotes] = useState(false)
  const [failed, setFailed] = useState(false)

  async function exportJson() {
    setFailed(false)
    const exportedAt = formatLocalIso(new Date())
    try {
      await exportJsonFile(`saccada-emdr-${exportedAt.slice(0, 10)}.json`, exportLabRecordsJson(records, { exportedAt, includeNotes }), copy.historyLink)
    } catch (error) {
      // Closing the Android share sheet is reported as an error too.
      setFailed(!/cancel/i.test(String(error)))
    }
  }

  if (!records.length) return <p className="mt-8 text-[15px] leading-relaxed text-text-muted">{notes.empty}</p>

  return (
    <div className="mt-6">
      <p className="text-[13px] leading-relaxed text-text-muted">{notes.about}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button variant="outline" className="h-12 px-5" onClick={exportJson}>{notes.export}</Button>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-text-bright">
          <input type="checkbox" className="size-4.5 accent-turmeric" checked={includeNotes} onChange={event => setIncludeNotes(event.target.checked)} />
          {notes.includeNotes}
        </label>
      </div>
      {failed && <p role="alert" className="mt-2 text-sm text-lotus">{notes.exportFailed}</p>}
      <ul className="mt-6 border-t border-border-ornament">
        {records.map(record => <Note key={record.id} copy={copy} lang={lang} record={record} />)}
      </ul>
    </div>
  )
}

function Note({ copy, lang, record }: { copy: EmdrCopy; lang: string; record: LabRecord }) {
  const { notes } = copy
  const [confirming, setConfirming] = useState(false)
  const date = (iso: string) => new Date(iso).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' })
  const find = (moment: LabCheck['moment']) => record.checks.filter(check => check.moment === moment)
  const [before] = find('before')
  const [after] = find('after')
  const passes = record.sets.reduce((sum, set) => sum + set.passesDone, 0)
  const slowest = Math.max(0, ...record.sets.map(set => set.frameP95Ms))

  function remove() {
    void deleteLabRecord(record.id)
    void cancelLabReminder(record.id)
  }

  return (
    <li className="border-b border-border-ornament py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <time dateTime={record.startedAt} className="font-semibold text-text-bright">{date(record.startedAt)}</time>
        <span className="text-sm text-gold">
          {notes.status[record.status]}{record.stopReason && `: ${notes.reason[record.stopReason]}`}
        </span>
      </div>
      <div className="mt-2 space-y-1 text-sm leading-relaxed text-text-muted tabular-nums">
        <p>{notes.sets(record.sets.length, passes)}</p>
        {(before?.distress !== undefined || after?.distress !== undefined) && (
          <p className="text-text-bright">{notes.distress(String(before?.distress ?? '—'), String(after?.distress ?? '—'))}</p>
        )}
        {after && <Feeling copy={copy} check={after} />}
        {find('later').map(check => check.outcome === 'pending'
          ? <p key={check.delay}>{notes.laterPending(date(check.dueAt))}</p>
          : (
            <div key={check.delay}>
              <p>
                {notes.laterAnswer[check.delay ?? '']}:{' '}
                {check.outcome !== 'answered' ? notes.skipped : check.distress !== undefined && `${copy.distressNow.toLocaleLowerCase(lang)} ${check.distress}`}
              </p>
              <Feeling copy={copy} check={check} />
            </div>
          ))}
        {slowest > 0 && <p className="text-xs text-text-dim">{notes.frame(new Intl.NumberFormat(lang).format(slowest))}</p>}
      </div>
      {record.note && <p className="mt-3 border-l border-gold/50 pl-3 text-[15px] leading-relaxed whitespace-pre-wrap text-text-bright [overflow-wrap:anywhere]">{record.note}</p>}
      <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 text-sm">
        {confirming ? (
          <>
            <span className="text-text-bright">{notes.removeConfirm}</span>
            <button type="button" className="min-h-11 text-lotus" onClick={remove}>{notes.remove}</button>
            <button type="button" className="min-h-11 text-text-muted" onClick={() => setConfirming(false)}>{notes.keep}</button>
          </>
        ) : <button type="button" className="min-h-11 text-text-muted hover:text-lotus" onClick={() => setConfirming(true)}>{notes.remove}</button>}
      </div>
    </li>
  )
}

function Feeling({ copy, check }: { copy: EmdrCopy; check: LabCheck }) {
  return (
    <>
      {check.change !== undefined && <p>{copy.change[check.change]} ({formatChange(check.change)})</p>}
      {check.effects && (
        <p>{check.effects.map(({ kind, severity }) => `${copy.effects[kind]}: ${copy.post.severity[severity]}`).join(' · ')}</p>
      )}
    </>
  )
}
