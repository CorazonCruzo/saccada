import { useState } from 'react'
import { Play, SlidersHorizontal, ScanEye } from 'lucide-react'
import { GazePath } from './GazePath'
import { useSessionStore } from '@/entities/session'
import { PatternPicker } from '@/widgets/pattern-picker'
import { useStartSession } from '@/pages/pre-session/useStartSession'
import { PreSessionDialog } from '@/pages/pre-session/PreSessionPage'
import { useTranslation } from '@/shared/lib/i18n'
import { practiceDuration } from '@/shared/lib/format'

export default function HomePage() {
  const { selectedPattern, selectPattern, sessionDuration, sensitivityDismissed } = useSessionStore()
  const [dialog, setDialog] = useState<'start' | 'settings' | 'preview' | null>(null)
  const { t, tp, locale } = useTranslation()
  const startSession = useStartSession()
  const pattern = tp(selectedPattern.id)

  return (
    <main>
      <PatternPicker onSelect={(p) => { selectPattern(p); setDialog('settings') }} />
      <section className="quick-practice" aria-label={t.home.quickStart}>
        <button className="hero-preview" aria-label={t.home.preview + ' · ' + t.trajectory[selectedPattern.trajectory]}
          onClick={() => setDialog('preview')}>
          <GazePath paused={dialog !== null} />
          <span><ScanEye size={16} />{t.home.preview}</span>
        </button>
        <div className="quick-controls">
          <button className="tune" aria-label={t.sessionSettings.title} title={t.sessionSettings.title}
            onClick={() => setDialog('settings')}><SlidersHorizontal size={18} /></button>
          <div className="quick-name">{pattern.name} <span>· {practiceDuration(sessionDuration, locale)}</span></div>
          <button className="start" onClick={() => sensitivityDismissed ? startSession() : setDialog('start')}>
            <Play size={15} fill="currentColor" />{t.sessionSettings.beginSession}
          </button>
        </div>
      </section>
      {dialog && <PreSessionDialog initialStep={dialog}
        onOpenChange={open => { if (!open) setDialog(null) }} />}
    </main>
  )
}
