import { useState, useRef, useEffect } from 'react'
import { Camera, Headphones, ShieldCheck, ScanEye, Compass, LockKeyhole } from 'lucide-react'
import { PaceDemo } from './PaceDemo'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from '@/shared/lib/i18n'
import { isAtlantis } from '@/shared/config/edition'
import { daylightBindu } from '@/shared/config/palette'
import { drawBindu } from '@/features/animation'
import { setupCanvas } from '@/shared/lib/canvas'
import { Button } from '@/shared/ui/button'

const devanagariTitles = [
  '\u0926\u0943\u0937\u094D\u091F\u093F \u092D\u0947\u0926',
  'दृष्टि',
  '\u092C\u093F\u0928\u094D\u0926\u0941',
  '\u0928\u093E\u0926',
  '\u0935\u093F\u0935\u0947\u0915',
  '\u0917\u094B\u092A\u0928\u0940\u092F',
]

const symbols = [Compass, ScanEye, null, Headphones, ShieldCheck, LockKeyhole]

export default function OnboardingPage() {
  const [params] = useSearchParams()
  const [current, setCurrent] = useState(() => params.has('gaze') ? 1 : 0)
  const navigate = useNavigate()
  const { t, showDevanagari } = useTranslation()
  const [intro, ...rest] = t.onboarding.slides
  const slides = [intro, { title: t.gaze.title, body: t.gaze.motion }, ...rest]
  const isLast = current === slides.length - 1
  const slide = slides[current]
  const Symbol = symbols[current]
  const guide = useRef<HTMLElement>(null)

  function go(step: number) {
    if (step >= slides.length) {
      navigate('/', { replace: true })
      return
    }
    setCurrent(step)
    guide.current?.scrollTo(0, 0)
  }

  return (
    <main className="practice-guide" ref={guide}>
      <div className="guide-content">
        <nav className="guide-steps" aria-label={t.home.guide}>
          {slides.map(({ title }, i) => (
            <button key={i} aria-current={i === current ? 'step' : undefined} title={title}
              aria-label={title} onClick={() => go(i)} />
          ))}
        </nav>
        <div className="guide-emblem">
          {Symbol ? <Symbol size={34} strokeWidth={1.25} /> : <BinduPreview />}
        </div>
        {showDevanagari && <p lang="sa" className="font-devanagari text-lg text-gold">{devanagariTitles[current]}</p>}
        <h1 aria-live="polite" className="font-display text-text-bright">{slide.title}</h1>
        <p className="guide-lead">{slide.body}</p>
        {current === 1 && <>
          <PaceDemo />
          <p className="guide-note">{t.gaze.still}</p>
          <p className="guide-note">{t.gaze.privacy}</p>
          <p className="guide-note guide-small">{t.calibration.smallScreenMessage}</p>
          <button className="guide-setup" onClick={() => navigate('/?camera=1', { replace: true })}>
            <Camera size={18} />{t.gaze.setup}
          </button>
        </>}
        <div className="guide-actions">
          {current > 0 && <Button size="lg" variant="outline" onClick={() => go(current - 1)}>
            {t.onboarding.prev}
          </Button>}
          <Button size="lg" onClick={() => go(current + 1)}>
            {isLast ? t.onboarding.getStarted : t.onboarding.next}
          </Button>
        </div>
        {!isLast && <button onClick={() => go(slides.length)} className="guide-skip">{t.onboarding.skip}</button>}
      </div>
    </main>
  )
}

/** Small pulsating bindu shown on the "Follow the Bindu" slide */
function BinduPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    setupCanvas(canvas, 80, 80)

    function animate() {
      const ctx = canvas!.getContext('2d')
      if (!ctx) return
      const dpr = window.devicePixelRatio || 1
      const w = canvas!.width / dpr
      const h = canvas!.height / dpr
      ctx.clearRect(0, 0, w, h)
      const phase = performance.now() / 1000 * 1.8
      const day = isAtlantis && document.documentElement.classList.contains('light')
      drawBindu(ctx, w / 2, h / 2, day ? daylightBindu.saffron : '#c4956a', phase, 14, 1, day)
      rafRef.current = requestAnimationFrame(animate)
    }

    rafRef.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  return <canvas ref={canvasRef} className="h-20 w-20" />
}
