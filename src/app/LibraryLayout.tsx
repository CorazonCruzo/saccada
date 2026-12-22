import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BookOpen, CircleHelp, Download, History, Moon, Settings, Sun, Flower2 } from 'lucide-react'
import { useTranslation } from '@/shared/lib/i18n'
import { useThemeStore } from '@/shared/lib/theme'
import { Wordmark } from '@/shared/ui/ornaments'

interface InstallEvent extends Event {
  prompt(): Promise<void>
}

export function LibraryLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const setMode = useThemeStore(s => s.setMode)
  const [install, setInstall] = useState<InstallEvent | null>(null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    function capture(event: Event) {
      event.preventDefault()
      setInstall(event as InstallEvent)
    }
    function clear() { setInstall(null) }
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', clear)
    return () => {
      window.removeEventListener('beforeinstallprompt', capture)
      window.removeEventListener('appinstalled', clear)
    }
  }, [])

  return (
    <div className="library-layout">
      <header className="masthead">
        <Link to="/" className="wordmark" aria-label="Saccada">
          <span lang="sa" className="font-devanagari">दृष्टि भेद</span>
          <Wordmark />
        </Link>
        <nav className="library-nav">
          <NavLink to="/"><Flower2 />{t.home.practices}</NavLink>
          <NavLink to="/history"><History />{t.history.title}</NavLink>
          <NavLink to="/about"><BookOpen />{t.about.title}</NavLink>
          <NavLink to="/settings"><Settings />{t.settingsPage.title}</NavLink>
        </nav>
        <div className="tools">
          <Link className="guide-action" to="/onboarding" title={t.home.guide} aria-label={t.home.guide}>
            <CircleHelp /><span>{t.home.guide}</span>
          </Link>
          {install && (
            <button className="install-action" title={t.home.install} aria-label={t.home.install}
              onClick={() => { void install.prompt(); setInstall(null) }}>
              <Download /><span>{t.home.install}</span>
            </button>
          )}
          <button className="theme-action" title={t.settingsPage.theme} aria-label={t.settingsPage.theme}
            onClick={() => setMode(document.documentElement.classList.contains('dark') ? 'light' : 'dark')}>
            <Sun className="hidden dark:block" /><Moon className="dark:hidden" />
          </button>
        </div>
      </header>
      <Outlet />
    </div>
  )
}
