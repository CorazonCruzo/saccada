import { useState } from 'react'
import { FileDown, ShieldCheck } from 'lucide-react'
import { formatLocalIso, listLabRecords } from '@/features/lab'
import { ConsentText, getSafetyCopy, resetConsent, useConsent } from '@/features/safety'
import { exportAllJson } from '@/features/session-history'
import { exportJsonFile } from '@/platform'
import { isAndroidBuild } from '@/shared/config/edition'
import { db } from '@/shared/lib/db'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog'
import { getPrivacyCopy } from './copy'

export function PrivacySection() {
  const { locale } = useTranslation()
  const { copy, lang } = getPrivacyCopy(locale)
  const { copy: safety } = getSafetyCopy(locale)
  const { acceptance, accepted } = useConsent()
  const [textOpen, setTextOpen] = useState(false)
  const [includeNotes, setIncludeNotes] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function handleReset() {
    setProblem(null)
    await resetConsent().catch(() => setProblem(copy.resetFailed))
  }

  async function handleExport() {
    setProblem(null)
    const exportedAt = formatLocalIso(new Date())
    try {
      const [records, sessions] = await Promise.all([listLabRecords(), db.sessions.orderBy('timestamp').reverse().toArray()])
      if (!records.length && !sessions.length) return setProblem(copy.empty)
      await exportJsonFile(`saccada-data-${exportedAt.slice(0, 10)}.json`, exportAllJson(records, sessions, { exportedAt, includeNotes }), copy.data)
    } catch (error) {
      // Closing the Android share sheet is reported as an error too.
      if (!/cancel/i.test(String(error))) setProblem(copy.exportFailed)
    }
  }

  const status = !acceptance ? copy.missing
    : accepted ? copy.accepted(new Date(acceptance.acceptedAt).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }), acceptance.version)
    : copy.outdated(acceptance.version)

  return (
    <section className="mt-10 border-t border-border-ornament pt-7" lang={lang}>
      <h2 className="font-display text-xl text-text-bright">{copy.title}</h2>

      {isAndroidBuild && (
        <p className="mt-4 flex gap-3 text-[15px] leading-relaxed text-text-bright">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-gold" />{copy.android}
        </p>
      )}

      <h3 className="mt-5 font-semibold text-text-bright">{copy.agreement}</h3>
      <p className="mt-1 text-[15px] leading-relaxed text-text-muted" aria-live="polite">{acceptance !== undefined && status}</p>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
        <Button variant="outline" className="h-12 px-5" aria-haspopup="dialog" onClick={() => setTextOpen(true)}>{copy.view}</Button>
        <Dialog open={textOpen} onOpenChange={setTextOpen}>
          <DialogContent lang={lang} aria-describedby={undefined} className="max-h-[88dvh] overflow-y-auto">
            <DialogTitle className="pr-8 font-display text-2xl leading-tight font-medium">{safety.consent.title}</DialogTitle>
            <div><ConsentText copy={safety} /></div>
          </DialogContent>
        </Dialog>
        {acceptance && <Button variant="ghost" className="h-12 px-3" onClick={handleReset}>{copy.reset}</Button>}
      </div>

      <h3 className="mt-7 font-semibold text-text-bright">{copy.data}</h3>
      <p className="mt-1 text-[15px] leading-relaxed text-text-muted">{copy.dataHint}</p>
      <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] text-text-bright">
        <input type="checkbox" className="size-4.5 accent-turmeric" checked={includeNotes} onChange={event => setIncludeNotes(event.target.checked)} />
        {copy.includeNotes}
      </label>
      <Button variant="outline" className="mt-2 h-auto min-h-12 px-5 whitespace-normal" onClick={handleExport}><FileDown />{copy.export}</Button>
      {problem && <p role="alert" className="mt-3 text-sm text-lotus">{problem}</p>}
    </section>
  )
}
