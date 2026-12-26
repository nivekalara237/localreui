import { useTheme } from '@/hooks/useTheme'
import { locales, useI18n, type Locale } from '@/i18n'
import { Button } from '../atoms/Button'

/** The language switch of the header and of the login page. */
export function LanguageSwitch() {
  const { t, locale, setLocale } = useI18n()
  return (
    <div className="mr-2 flex" role="group" aria-label={t('nav.language')}>
      {(Object.keys(locales) as Locale[]).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={locale === l}
          onClick={() => setLocale(l)}
          className={`h-7 border px-2 font-mono text-[11px] font-medium uppercase ${
            locale === l ? 'border-ink bg-ink text-canvas' : 'border-line-strong text-muted hover:text-ink'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

/** The light / dark switch of the header and of the login page. */
export function ThemeButton() {
  const { t } = useI18n()
  const { dark, toggle } = useTheme()
  const label = dark ? t('nav.themeLight') : t('nav.themeDark')
  return <Button variant="ghost" iconOnly icon={dark ? 'sun' : 'moon'} onClick={toggle} aria-label={label} title={label} />
}
