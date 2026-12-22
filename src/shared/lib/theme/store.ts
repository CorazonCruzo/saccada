import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'light' | 'dark' | 'system' | 'solar'

interface ThemeStore {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      mode: 'dark',
      setMode: (mode) => set({ mode }),
    }),
    { name: 'saccada-theme' },
  ),
)

/** Resolve 'system' or 'solar' to 'light' or 'dark' */
export function resolveTheme(mode: ThemeMode, now: Date = new Date()): 'light' | 'dark' {
  if (mode === 'solar') {
    const hour = now.getHours()
    return hour >= 7 && hour < 19 ? 'light' : 'dark'
  }
  if (mode !== 'system') return mode
  if (typeof window === 'undefined') return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Apply the resolved theme to the DOM (html class + meta theme-color) */
export function applyTheme(resolved: 'light' | 'dark') {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(resolved)

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#090b15' : '#f7f3ee')
  }
}
