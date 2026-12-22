import { useEffect, useRef, useState } from 'react'
import { Check, Copy, RefreshCw } from 'lucide-react'
import { useTranslation } from '@/shared/lib/i18n'
import type { CameraIssue } from './cameraPermission'

const settings = 'brave://settings/content/camera'

function BraveInstructions() {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)
  const address = useRef<HTMLElement>(null)

  useEffect(() => {
    const browser = navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } }
    void browser.brave?.isBrave?.().then(setOpen).catch(() => {})
  }, [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(settings)
      setCopied(true)
    } catch {
      if (address.current) {
        const range = document.createRange()
        range.selectNodeContents(address.current)
        window.getSelection()?.removeAllRanges()
        window.getSelection()?.addRange(range)
      }
    }
  }

  return (
    <details className="mt-2" open={open} onToggle={e => {
      setOpen(e.currentTarget.open)
      if (e.currentTarget.open) e.currentTarget.closest('.camera-help')?.scrollIntoView?.({ block: 'nearest' })
    }}>
      <summary className="cursor-pointer font-semibold text-teal">Brave</summary>
      <p className="mt-1">{t.gaze.brave}</p>
      <button type="button" onClick={copy} className="flex max-w-full flex-wrap items-center gap-2 text-teal">
        <code ref={address} className="select-all break-all text-xs">{settings}</code>
        {copied ? <><Check size={15} />{t.gaze.copied}</> : <Copy size={15} />}
      </button>
    </details>
  )
}

export function CameraHelp({ issue, retry }: { issue: CameraIssue; retry: () => void }) {
  const { t } = useTranslation()
  const message = issue === 'denied' ? t.sessionSettings.cameraDenied
    : issue === 'unsupported' ? t.sessionSettings.cameraNotAvailable : t.gaze[issue]
  return (
    <div className="camera-help mt-2 text-left text-sm leading-relaxed text-text-muted">
      <p role="alert" className="text-text-bright">{message}</p>
      {issue === 'denied' && <>
        {location.origin !== 'null' && <p className="break-all font-semibold text-gold">{location.origin}</p>}
        <BraveInstructions />
      </>}
      <button type="button" className="mt-1 flex min-h-10 cursor-pointer items-center gap-2 font-bold text-teal" onClick={retry}>
        <RefreshCw size={15} />{t.gaze.retry}
      </button>
    </div>
  )
}
