import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { formatBytes, formatDate, formatDateTime, formatSize, osLabel } from '@/lib/format'
import { en, type MessageKey } from './messages/en'
import { fr } from './messages/fr'

export const locales = { en, fr }
export type Locale = keyof typeof locales
export type Vars = Record<string, string | number>

const STORAGE_KEY = 'lr-lang'

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && saved in locales) return saved as Locale
  } catch {
    /* stockage indisponible */
  }
  return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

function interpolate(text: string, vars?: Vars) {
  return vars ? text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`)) : text
}

function createI18n(locale: Locale, setLocale: (locale: Locale) => void) {
  const messages = locales[locale]
  const plurals = new Intl.PluralRules(locale)
  const t = (key: MessageKey, vars?: Vars) => interpolate(messages[key], vars)
  return {
    locale,
    setLocale,
    t,
    plural: (one: MessageKey, other: MessageKey, count: number) =>
      t(plurals.select(count) === 'one' ? one : other, { count }),
    formatDate: (iso: string) => formatDate(iso, locale),
    formatDateTime: (iso: string) => formatDateTime(iso, locale),
    formatSize: (bytes: number) => formatSize(bytes, locale),
    formatBytes: (bytes: number) => formatBytes(bytes, locale),
    osLabel: (os: string | null) => osLabel(os, t),
  }
}

export type I18n = ReturnType<typeof createI18n>

export const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* stockage indisponible */
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const value = useMemo(() => createI18n(locale, setLocale), [locale, setLocale])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
