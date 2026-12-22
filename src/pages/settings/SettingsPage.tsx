import { Check, Moon, Sun, SunMoon, Sunrise } from 'lucide-react'
import { useTranslation, useLocaleStore, locales, localeNames } from '@/shared/lib/i18n'
import { useDocumentMeta } from '@/shared/lib/seo'
import { useThemeStore, type ThemeMode } from '@/shared/lib/theme'
import { Button } from '@/shared/ui/button'
import { PageHeading } from '@/shared/ui/page-heading'
import { getPrivacyCopy } from './copy'
import { PrivacySection } from './PrivacySection'

const themeModes: ThemeMode[] = ['light', 'dark', 'solar', 'system']
const themeIcons = { light: Sun, dark: Moon, solar: Sunrise, system: SunMoon }

export default function SettingsPage() {
  const { t } = useTranslation()
  useDocumentMeta('settings')
  const { locale, setLocale } = useLocaleStore()
  const { copy: extra } = getPrivacyCopy(locale)
  const { mode, setMode } = useThemeStore()
  const languages = new Intl.DisplayNames([locale], { type: 'language' })
  const themeLabels = {
    light: t.settingsPage.themeLight,
    dark: t.settingsPage.themeDark,
    solar: extra.themeSolar,
    system: t.settingsPage.themeSystem,
  }

  return (
    <main className="library-page">
      <div className="mx-auto w-full max-w-xl">
        <PageHeading title={t.settingsPage.title} />

        <section className="mt-7">
          <h2 className="font-display text-xl text-text-bright">{t.settingsPage.theme}</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {themeModes.map(m => {
              const Icon = themeIcons[m]
              return (
                <Button
                  key={m}
                  aria-pressed={mode === m}
                  className="choice min-h-24 h-auto flex-col gap-2 rounded-2xl px-1 py-3 whitespace-normal"
                  variant="outline"
                  onClick={() => setMode(m)}
                >
                  <Icon aria-hidden="true" className="size-6" strokeWidth={1.5} />
                  {themeLabels[m]}
                </Button>
              )
            })}
          </div>
          {mode === 'solar' && (
            <p className="mt-3 text-sm text-text-muted">{extra.themeSolarHint}</p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="font-display text-xl text-text-bright">{t.settingsPage.language}</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            {locales.map(loc => {
              const localized = loc === 'ja' || loc === 'zh'
              return (
                <Button
                  key={loc}
                  lang={localized ? locale : loc}
                  variant="outline"
                  aria-pressed={locale === loc}
                  className="choice h-12 justify-between rounded-xl px-3 sm:px-4"
                  onClick={() => setLocale(loc)}
                >
                  {localized ? languages.of(loc) : localeNames[loc]}
                  {locale === loc && <Check size={17} />}
                </Button>
              )
            })}
          </div>
        </section>

        <PrivacySection />
      </div>
    </main>
  )
}
