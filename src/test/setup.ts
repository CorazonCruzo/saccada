import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Node 26 can shadow jsdom storage with an undefined global.
if (!globalThis.localStorage) {
  const { jsdom } = globalThis as typeof globalThis & { jsdom: { window: Window } }
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
}
