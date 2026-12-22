import type { ReactNode } from 'react'

/** The page moves the focus here on every step, so that a screen reader announces it. */
export function StepHeading({ children }: { children: ReactNode }) {
  return (
    <h2 id="emdr-step" tabIndex={-1} className="font-display text-2xl leading-tight font-medium text-balance text-text-bright outline-none! sm:text-3xl">
      {children}
    </h2>
  )
}
