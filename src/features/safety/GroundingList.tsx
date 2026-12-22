import type { SafetyCopy } from './copy'

export function GroundingList({ copy }: { copy: SafetyCopy }) {
  return (
    <ol className="space-y-3">
      {copy.grounding.steps.map(([count, text]) => (
        <li key={count} className="flex items-baseline gap-4">
          <span className="w-6 text-center font-display text-2xl text-gold tabular-nums">{count}</span>
          <span className="text-base text-text-bright">{text}</span>
        </li>
      ))}
    </ol>
  )
}
