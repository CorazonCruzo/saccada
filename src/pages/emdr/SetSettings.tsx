import { useEffect, useRef, useState, type ReactNode } from 'react'
import { setDurationMs, type StimulusParams } from '@/core'
import type { BilateralTimbre } from '@/entities/pattern'
import type { AudioEngine } from '@/features/audio'
import { Choices } from '@/features/safety'
import { isHapticsSupported } from '@/platform'
import { Button } from '@/shared/ui/button'
import { Slider } from '@/shared/ui/slider'
import type { EmdrCopy } from './copy'
import { EmdrHorizonBar } from './EmdrHorizonBar'
import {
  AMPLITUDE, BILATERAL_TIMBRES, BINDU_HEX, BINDU_PRESETS, CYCLE_MS, DOT_SCALE, EMDR_BACKGROUNDS, PASSES, TRAJECTORIES,
  audioConfigFor, gainFor, type EmdrBackgroundId, type EmdrBinduPreset,
} from './settings'

const EAR_MS = 1100

interface SetSettingsProps {
  copy: EmdrCopy
  lang: string
  params: Readonly<StimulusParams>
  volume: number
  timbre: BilateralTimbre
  binduPreset: EmdrBinduPreset
  engine: AudioEngine
  onChange: (params: Partial<StimulusParams>) => void
  onVolumeChange: (volume: number) => void
  onTimbreChange: (timbre: BilateralTimbre) => void
  onBinduPresetChange: (preset: EmdrBinduPreset) => void
  onEarChange?: (ear: 'left' | 'right' | null) => void
}

export function SetSettings({
  copy, lang, params, volume, timbre, binduPreset, engine,
  onChange, onVolumeChange, onTimbreChange, onBinduPresetChange, onEarChange,
}: SetSettingsProps) {
  const { settings } = copy
  const format = (value: number, digits = 1) =>
    new Intl.NumberFormat(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
  const percent = (value: number) => new Intl.NumberFormat(lang, { style: 'percent' }).format(value)
  const canVibrate = isHapticsSupported()
  const activeBackground: EmdrBackgroundId = EMDR_BACKGROUNDS.find(bg => bg === params.backgroundId) ?? 'none'

  return (
    <details className="border-y border-border-ornament py-1">
      <summary className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-x-4 text-[15px]">
        <span className="text-gold">{settings.title}</span>
        <span className="text-sm text-text-muted tabular-nums">
          {params.passesPerSet} × {settings.seconds(format(params.cycleDurationMs / 1000))}
        </span>
      </summary>
      <div className="space-y-6 pt-3 pb-5">
        <Setting title={settings.passes} value={params.passesPerSet} hint={settings.passesHint}>
          <Choices label={settings.passes} value={params.passesPerSet} className="grid-cols-3"
            options={PASSES.presets.map(value => ({ value, text: value }))} onSelect={passesPerSet => onChange({ passesPerSet })} />
          <Slider className="mt-4" aria-label={settings.passes} min={PASSES.min} max={PASSES.max} step={1}
            value={[params.passesPerSet]} onValueChange={([passesPerSet]) => onChange({ passesPerSet })} />
        </Setting>

        <Setting title={settings.cycle} value={settings.seconds(format(params.cycleDurationMs / 1000))}
          hint={settings.total(format(setDurationMs(params) / 1000, 0))}>
          <Slider aria-label={settings.cycle} {...CYCLE_MS}
            value={[params.cycleDurationMs]} onValueChange={([cycleDurationMs]) => onChange({ cycleDurationMs })} />
        </Setting>

        <Setting title={settings.direction}>
          <Choices label={settings.direction} value={params.trajectory} className="grid-cols-1 min-[380px]:grid-cols-3 [&>button]:text-[13px]"
            options={TRAJECTORIES.map(value => ({ value, text: settings.directions[value] }))} onSelect={trajectory => onChange({ trajectory })} />
        </Setting>

        <Setting title={settings.amplitude} value={percent(params.amplitude)}>
          <Slider aria-label={settings.amplitude} {...AMPLITUDE}
            value={[params.amplitude]} onValueChange={([amplitude]) => onChange({ amplitude })} />
        </Setting>

        <Setting title={settings.dotSize} value={percent(params.visualScale)}>
          <Slider aria-label={settings.dotSize} {...DOT_SCALE}
            value={[params.visualScale]} onValueChange={([visualScale]) => onChange({ visualScale })} />
        </Setting>

        <Setting title={settings.bindu}>
          <Choices
            label={settings.bindu}
            value={binduPreset}
            className="grid-cols-1 min-[380px]:grid-cols-3 [&>button]:text-[13px]"
            options={BINDU_PRESETS.map(value => ({
              value,
              text: (
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: BINDU_HEX[value],
                      boxShadow: `inset 0 0 0 1px rgba(9, 18, 22, 0.55), 0 0 8px ${BINDU_HEX[value]}`,
                    }}
                    aria-hidden="true"
                  />
                  {settings.binduPresets[value]}
                </span>
              ),
            }))}
            onSelect={onBinduPresetChange}
          />
        </Setting>

        <Setting title={settings.background}>
          <Choices
            label={settings.background}
            value={activeBackground}
            className="grid-cols-1 min-[380px]:grid-cols-3 [&>button]:text-[13px]"
            options={EMDR_BACKGROUNDS.map(value => ({ value, text: settings.backgrounds[value] }))}
            onSelect={backgroundId => onChange({ backgroundId })}
          />
        </Setting>

        <div>
          <Toggle label={settings.sound} checked={params.soundEnabled} onChange={soundEnabled => onChange({ soundEnabled })} />
          {params.soundEnabled && (
            <div className="mt-3 space-y-4">
              <Setting title={settings.timbre}>
                <Choices
                  label={settings.timbre}
                  value={timbre}
                  className="grid-cols-1 min-[380px]:grid-cols-3 [&>button]:text-[13px]"
                  options={BILATERAL_TIMBRES.map(value => ({ value, text: settings.timbres[value] }))}
                  onSelect={onTimbreChange}
                />
              </Setting>
              <Slider aria-label={settings.volume} min={0} max={100} step={1} value={[volume]}
                onValueChange={([value]) => { onVolumeChange(value); engine.setVolume(gainFor(value)) }} />
              <EarTest
                copy={copy}
                params={params}
                volume={volume}
                timbre={timbre}
                binduPreset={binduPreset}
                engine={engine}
                onEarChange={onEarChange}
              />
              {params.trajectory === 'vertical' && <Hint>{settings.verticalSound}</Hint>}
              <Hint>{settings.bluetooth}</Hint>
            </div>
          )}
        </div>

        <div>
          <Toggle label={settings.haptics} checked={canVibrate && params.hapticEnabled} disabled={!canVibrate}
            onChange={hapticEnabled => onChange({ hapticEnabled })} />
          <Hint>{canVibrate ? settings.hapticsHint : settings.hapticsMissing}</Hint>
        </div>
      </div>
    </details>
  )
}

function Setting({ title, value, hint, children }: { title: string; value?: ReactNode; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-3 flex items-baseline justify-between gap-3 text-sm text-text-bright">
        {title}<span className="text-gold tabular-nums">{value}</span>
      </p>
      {children}
      {hint && <Hint>{hint}</Hint>}
    </div>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[13px] leading-relaxed text-text-muted">{children}</p>
}

function Toggle({ label, checked, disabled, onChange }: {
  label: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm text-text-bright has-disabled:cursor-default has-disabled:opacity-60">
      {label}
      <input type="checkbox" role="switch" className="size-5 accent-turmeric" checked={checked} disabled={disabled}
        onChange={event => onChange(event.target.checked)} />
    </label>
  )
}

/** Plays the chosen timbre in the left ear, then in the right one, while sweeping the live bindu. */
function EarTest({
  copy, params, volume, timbre, binduPreset, engine, onEarChange,
}: {
  copy: EmdrCopy
  params: Readonly<StimulusParams>
  volume: number
  timbre: BilateralTimbre
  binduPreset: EmdrBinduPreset
  engine: AudioEngine
  onEarChange?: (ear: 'left' | 'right' | null) => void
}) {
  const [ear, setEar] = useState<'left' | 'right' | null>(null)
  const activeRef = useRef(false)
  const earCallbackRef = useRef(onEarChange)
  useEffect(() => { earCallbackRef.current = onEarChange }, [onEarChange])

  useEffect(() => {
    activeRef.current = ear !== null
    earCallbackRef.current?.(ear)
    if (!ear) return
    engine.setPan(ear === 'left' ? -1 : 1)
    engine.triggerBilateralEdge?.(ear)
    const timer = setTimeout(() => {
      if (ear === 'right') {
        activeRef.current = false
        engine.stop(0.06)
      }
      setEar(ear === 'left' ? 'right' : null)
    }, EAR_MS)
    return () => clearTimeout(timer)
  }, [ear, engine])

  // Only stop audio on unmount if the ear test was actually playing.
  useEffect(() => () => {
    earCallbackRef.current?.(null)
    if (activeRef.current) engine.stop(0.06)
  }, [engine])

  function toggle() {
    if (ear) {
      activeRef.current = false
      engine.stop(0.06)
      setEar(null)
      return
    }
    activeRef.current = true
    engine.init()
    engine.setVolume(gainFor(volume))
    engine.start(audioConfigFor(params, timbre))
    setEar('left')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={toggle}>
          {ear ? copy.settings.testStop : copy.settings.test}
        </Button>
        <span role="status" className="text-sm font-semibold text-gold">{ear && copy.settings.ears[ear]}</span>
      </div>
      {ear && (
        <EmdrHorizonBar
          compact
          activeEar={ear}
          binduPreset={binduPreset}
          label={copy.settings.horizonLabel}
          leftLabel={copy.settings.ears.left}
          rightLabel={copy.settings.ears.right}
        />
      )}
    </div>
  )
}
