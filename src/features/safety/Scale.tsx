import type { ReactNode } from 'react'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'
import type { SafetyCopy } from './copy'
import { formatChange } from './format'

interface ChoicesProps<T extends string | number> {
  label: string
  options: { value: T; text: ReactNode; label?: string }[]
  value: T | null
  onSelect: (value: T) => void
  className?: string
}

/** A row of large buttons, one of which can be chosen. */
export function Choices<T extends string | number>({ label, options, value, onSelect, className }: ChoicesProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn('grid gap-1.5', className)}>
      {options.map(option => (
        <Button key={option.value} variant="outline" aria-pressed={value === option.value} aria-label={option.label}
          className="choice h-auto min-h-12 min-w-0 px-1 whitespace-normal tabular-nums" onClick={() => onSelect(option.value)}>
          {option.text}
        </Button>
      ))}
    </div>
  )
}

interface ScaleProps {
  copy: SafetyCopy
  value: number | null
  onSelect: (value: number) => void
}

const DISTRESS = Array.from({ length: 11 }, (_, value) => ({ value, text: value }))

export function DistressScale({ copy, label, value, onSelect }: ScaleProps & { label: string }) {
  return (
    <div>
      <Choices label={label} options={DISTRESS} value={value} onSelect={onSelect} className="grid-cols-6 sm:grid-cols-11" />
      <p className="mt-2 flex justify-between gap-4 text-xs text-text-muted">
        <span>{copy.distressLow}</span><span className="text-right">{copy.distressHigh}</span>
      </p>
    </div>
  )
}

const CHANGE = [-3, -2, -1, 0, 1, 2, 3]

export function ChangeScale({ copy, value, onSelect }: ScaleProps) {
  const pos = value === null ? 50 : ((value + 3) / 6) * 100
  const tone = value === null ? 'neutral' : value <= -2 ? 'worse' : value >= 1 ? 'better' : 'neutral'
  return (
    <div>
      <Choices label={copy.changeQuestion} value={value} onSelect={onSelect} className="grid-cols-7"
        options={CHANGE.map(item => ({ value: item, text: formatChange(item), label: `${formatChange(item)}: ${copy.change[item]}` }))} />
      <div className="balance-gauge" data-tone={tone} data-active={value !== null || undefined} aria-hidden="true">
        <span className="balance-gauge__axis" />
        <span className="balance-gauge__center" />
        <span className="balance-gauge__needle" style={{ left: `${pos}%` }} />
      </div>
      <p className="mt-2 grid grid-cols-3 gap-2 text-xs text-text-muted">
        <span>{copy.change[-3]}</span>
        <span className="text-center font-semibold text-gold" aria-live="polite">{value !== null && copy.change[value]}</span>
        <span className="text-right">{copy.change[3]}</span>
      </p>
    </div>
  )
}
