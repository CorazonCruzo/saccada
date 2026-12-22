import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { needsConsent, type EmdrPhase, type LabRecord } from '@/core'
import { useAudio, type AudioEngine } from '@/features/audio'
import {
  formatLocalIso, listActiveLabSessions, listLabRecords, listPendingLaterChecks, loadConsent, recoverStaleLabRecords,
} from '@/features/lab'
import { enterPracticeDisplay, exitPracticeDisplay } from '@/platform'
import { isMobile, isPortrait } from '@/shared/lib/hints'
import { useTranslation } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import { PageHeading } from '@/shared/ui/page-heading'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { ActiveSet } from './ActiveSet'
import { BetweenSetsStep } from './BetweenSetsStep'
import { ConsentStep } from './ConsentStep'
import { getEmdrCopy } from './copy'
import { GroundingList } from './GroundingList'
import { LabNotes } from './LabNotes'
import { LaterCheckCard } from './LaterCheckCard'
import { PostCheckStep } from './PostCheckStep'
import { DistressScale } from './Scale'
import { EmdrController } from './sessionController'
import { loadSettings, saveSettings } from './settings'
import { SetSettings } from './SetSettings'
import { StepHeading } from './StepHeading'

/** Closes what a crash left open, then looks for the consent. */
async function openSession(): Promise<EmdrController> {
  const { params } = loadSettings()
  try {
    await recoverStaleLabRecords(await listActiveLabSessions())
    return new EmdrController({ consentAccepted: !needsConsent(await loadConsent()), params })
  } catch {
    // Without storage the practice still works, but the consent is asked every time.
    return new EmdrController({ consentAccepted: false, params, saveFailed: true })
  }
}

export default function EmdrPage() {
  const engine = useAudio()
  const { locale } = useTranslation()
  const { copy, lang } = getEmdrCopy(locale)
  const [controller, setController] = useState<EmdrController | null>(null)
  const [due, setDue] = useState<LabRecord[]>([])

  useEffect(() => {
    let cancelled = false
    void openSession().then(opened => { if (!cancelled) setController(opened) })
    return () => { cancelled = true }
  }, [])

  // The time of a later check can come while the page stays open in the background.
  useEffect(() => {
    let cancelled = false
    async function refresh() {
      if (document.hidden) return
      const records = await listPendingLaterChecks(formatLocalIso(new Date())).catch(() => [])
      if (!cancelled) setDue(records)
    }
    void refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  // A layout effect runs before the set is torn down, so its last numbers are saved.
  useLayoutEffect(() => () => controller?.leave(), [controller])

  return (
    <div className="library-layout" lang={lang}>
      <main className="library-page">
        <div className="mx-auto w-full max-w-xl">
          {controller
            ? <EmdrView controller={controller} engine={engine} due={due} onDueClosed={id => setDue(list => list.filter(record => record.id !== id))}
                onRestart={() => { void openSession().then(setController) }} />
            : <><PageHeading title={copy.title} /><p role="status" className="mt-8 text-sm text-text-muted">{copy.loading}</p></>}
        </div>
      </main>
    </div>
  )
}

/** Nothing is running in these phases: the page can show its heading, tabs and the way back. */
const IDLE: EmdrPhase[] = ['consent_required', 'pre_check', 'ready', 'complete']
/** The phone stays sideways from the first active set through pauses, never twisting on ready/notes. */
const PRACTISING: EmdrPhase[] = ['active_set', 'between_sets']

/** The native calls are asynchronous: one after another, or "exit" can overtake "enter". */
let display: Promise<void> = Promise.resolve()

interface EmdrViewProps {
  controller: EmdrController
  engine: AudioEngine
  due: LabRecord[]
  onDueClosed: (id: string) => void
  onRestart: () => void
}

function EmdrView({ controller, engine, due, onDueClosed, onRestart }: EmdrViewProps) {
  const { session, saveFailed } = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  const { locale } = useTranslation()
  const { copy, lang } = getEmdrCopy(locale)
  const [search, setSearch] = useSearchParams()
  const [volume, setVolume] = useState(() => loadSettings().volume)
  const [answerLost, setAnswerLost] = useState(false)
  const records = useLiveQuery(() => listLabRecords().catch(() => []), [])
  const { phase, params } = session
  const tab = search.get('tab') === 'notes' ? 'notes' : 'practice'
  const idle = IDLE.includes(phase)

  useEffect(() => { saveSettings({ params, volume }) }, [params, volume])

  // Not on the first render: then the later check above comes first.
  const shownPhase = useRef(phase)
  useEffect(() => {
    if (shownPhase.current === phase) return
    shownPhase.current = phase
    window.scrollTo(0, 0)
    document.getElementById('emdr-step')?.focus({ preventScroll: true })
  }, [phase])

  const practising = PRACTISING.includes(phase)
  const landscape = params.trajectory !== 'vertical'
  useEffect(() => {
    if (!practising) return
    display = display.then(() => enterPracticeDisplay(landscape))
    return () => { display = display.then(exitPracticeDisplay) }
  }, [practising, landscape])

  function openTab(value: string) {
    setSearch(value === 'notes' ? { tab: 'notes' } : {}, { replace: true })
  }

  if (phase === 'active_set' && session.frozenParams) {
    return (
      <ActiveSet params={session.frozenParams} volume={volume} engine={engine} label={copy.stopSet}
        attach={stop => controller.attachSet(stop)} onEnd={(...report) => controller.endSet(...report)} />
    )
  }

  const settings = (
    <SetSettings copy={copy} lang={lang} params={params} volume={volume} engine={engine}
      onChange={change => controller.changeParams(change)} onVolumeChange={setVolume} />
  )
  const [dueRecord] = due

  return (
    <>
      {idle && <>
        <PageHeading title={copy.title} />
        {dueRecord && <LaterCheckCard key={dueRecord.id} copy={copy} lang={lang} record={dueRecord}
          onClose={() => onDueClosed(dueRecord.id)} onSaveFailed={() => setAnswerLost(true)} />}
        <Tabs value={tab} onValueChange={openTab} className="mt-5">
          <TabsList variant="line">
            <TabsTrigger value="practice" className="px-3">{copy.practiceTab}</TabsTrigger>
            <TabsTrigger value="notes" className="px-3">{copy.notesTab} ({records?.length ?? 0})</TabsTrigger>
          </TabsList>
        </Tabs>
      </>}
      {(saveFailed || answerLost) && <p role="alert" className="mt-4 text-sm text-lotus">{copy.saveFailed}</p>}

      {idle && tab === 'notes' ? <LabNotes copy={copy} lang={lang} records={records ?? []} /> : (
        <div className="mt-7">
          {phase === 'consent_required' && <ConsentStep copy={copy} onAccept={adult => controller.acceptConsent(adult)} />}

          {phase === 'pre_check' && (
            <section>
              <StepHeading>{copy.distressNow}</StepHeading>
              <p className="mt-2 mb-5 text-[15px] text-text-muted">{copy.preCheckHint}</p>
              <DistressScale copy={copy} label={copy.distressNow} value={null} onSelect={distress => controller.answerBefore(distress)} />
              <Button variant="outline" className="mt-5 mb-8 h-12 w-full" onClick={() => controller.answerBefore(null)}>{copy.skip}</Button>
              {settings}
            </section>
          )}

          {phase === 'ready' && (
            <section>
              <StepHeading>{copy.ready.title}</StepHeading>
              <p className="mt-4 text-[15px] leading-relaxed text-text-bright">{copy.ready.how}</p>
              {landscape && isMobile() && isPortrait() && <p className="mt-2 text-[15px] text-text-muted">{copy.ready.landscape}</p>}
              <Button className="mt-6 h-16 w-full text-lg" onClick={() => controller.startSet()}>{copy.ready.start(1)}</Button>
              <p className="mt-3 mb-8 text-center text-sm text-text-muted">{copy.ready.stop}</p>
              {settings}
            </section>
          )}

          {phase === 'between_sets' && (
            <BetweenSetsStep key={session.sets.length} copy={copy} session={session} onAnswer={answers => controller.answerBetween(answers)}
              onContinue={() => controller.startSet()} onGround={() => controller.ground()} onFinish={() => controller.finish()} />
          )}

          {phase === 'grounding' && (
            <section className="mx-auto max-w-md">
              <StepHeading>{copy.grounding.title}</StepHeading>
              <div className="mt-7"><GroundingList copy={copy} /></div>
              <Button className="mt-8 h-14 w-full text-base" onClick={() => controller.grounded()}>{copy.grounding.calmer}</Button>
              <p className="mt-6 text-sm leading-relaxed text-text-muted">{copy.grounding.help}</p>
              <Button variant="ghost" className="mt-3 h-12" onClick={() => controller.leave()}>{copy.grounding.leave}</Button>
            </section>
          )}

          {phase === 'post_check' && <PostCheckStep copy={copy} session={session} onSave={check => controller.savePostCheck(check)} />}

          {phase === 'complete' && (
            <section>
              <StepHeading>{saveFailed ? copy.complete.titleUnsaved : copy.complete.title}</StepHeading>
              <p className="mt-4 text-[15px] leading-relaxed text-text-bright">{session.worsening ? copy.complete.worse : copy.complete.text}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button className="h-12 px-6" onClick={() => openTab('notes')}>{copy.complete.notes}</Button>
                {!session.worsening && <Button variant="outline" className="h-12 px-6" onClick={onRestart}>{copy.complete.again}</Button>}
                <Button asChild variant="outline" className="h-12 px-6"><Link to="/">{copy.complete.home}</Link></Button>
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}
