import { useNavigate } from 'react-router-dom'
import { useTranslation, useLocaleStore, locales, localeNames } from '@/shared/lib/i18n'
import type { Locale } from '@/shared/lib/i18n'
import { useThemeStore } from '@/shared/lib/theme'
import type { ThemeMode } from '@/shared/lib/theme'
import { Button } from '@/shared/ui/button'

const themeModes: ThemeMode[] = ['light', 'dark', 'system']

export default function SettingsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { locale, setLocale } = useLocaleStore()
  const { mode, setMode } = useThemeStore()

  const languages = new Intl.DisplayNames([locale], { type: 'language' })
  const themeLabels: Record<ThemeMode, string> = {
    light: t.settingsPage.themeLight,
    dark: t.settingsPage.themeDark,
    system: t.settingsPage.themeSystem,
  }

  return (
    <div className="library-page">
      <div className="mx-auto w-full max-w-lg">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-4xl text-text-bright">
            {t.settingsPage.title}
          </h1>
          <button
            onClick={() => navigate('/')}
            className="cursor-pointer font-heading text-base font-semibold tracking-wide text-text-muted transition-colors hover:text-text-bright"
          >
            {t.common.back}
          </button>
        </div>

        <div className="mt-8 space-y-6">
          {/* Theme */}
          <section>
            <h2 className="font-heading text-xs tracking-widest text-turmeric uppercase">
              {t.settingsPage.theme}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {themeModes.map((m) => (
                <Button
                  key={m}
                  aria-pressed={mode === m}
                  className="h-11 rounded-full px-4"
                  variant={mode === m ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setMode(m)}
                >
                  {themeLabels[m]}
                </Button>
              ))}
            </div>
          </section>

          {/* Language */}
          <section>
            <h2 className="font-heading text-xs tracking-widest text-turmeric uppercase">
              {t.settingsPage.language}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {locales.map((loc: Locale) => (
                <Button
                  key={loc}
                  variant={locale === loc ? 'default' : 'ghost'}
                  size="sm"
                  aria-pressed={locale === loc}
                  className="h-11 rounded-full px-4 font-body font-normal"
                  onClick={() => setLocale(loc)}
                >
                  {['ja', 'zh'].includes(loc) ? languages.of(loc) : localeNames[loc]}
                </Button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
