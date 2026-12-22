import { useEffect } from 'react'
import { useLocaleStore } from '@/shared/lib/i18n'
import { useThemeStore, resolveTheme, applyTheme } from '@/shared/lib/theme'
import { useFacetSheen } from '@/shared/lib/useFacetSheen'
import { AppRouter } from './router'

export function App() {
  const locale = useLocaleStore((s) => s.locale)
  const themeMode = useThemeStore((s) => s.mode)
  useFacetSheen()

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  // Apply theme class to <html> and update meta theme-color
  useEffect(() => {
    const sync = () => applyTheme(resolveTheme(themeMode))
    sync()

    if (themeMode === 'solar') {
      const interval = window.setInterval(sync, 60_000)
      document.addEventListener('visibilitychange', sync)
      return () => {
        window.clearInterval(interval)
        document.removeEventListener('visibilitychange', sync)
      }
    }

    // If system mode, listen for OS preference changes
    if (themeMode !== 'system') return

    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    mql.addEventListener('change', sync)
    return () => mql.removeEventListener('change', sync)
  }, [themeMode])

  return <AppRouter />
}
