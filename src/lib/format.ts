import type { MessageKey } from '@/i18n/messages/en'

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso))
}

/** Date and time, in the user's time zone. */
export function formatDateTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
}

const units = {
  en: ['B', 'KB', 'MB', 'GB', 'TB'],
  fr: ['o', 'Ko', 'Mo', 'Go', 'To'],
}

export function formatSize(bytes: number, locale: keyof typeof units): string {
  const names = units[locale]
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < names.length - 1) {
    value /= 1024
    unit++
  }
  const digits = unit === 0 ? 0 : 1
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return `${number.format(value)} ${names[unit]}`
}

/** The exact count, for a tooltip: "4 823 040 octets". */
export function formatBytes(bytes: number, locale: keyof typeof units): string {
  return `${new Intl.NumberFormat(locale).format(bytes)} ${locale === 'fr' ? 'octets' : 'bytes'}`
}

const osNames: Record<string, string> = {
  linux: 'Linux',
  darwin: 'macOS',
  windows: 'Windows',
  freebsd: 'FreeBSD',
}

export function osLabel(os: string | null, t: (key: MessageKey) => string): string {
  if (!os) return t('os.any')
  if (os === 'files') return t('os.files')
  return osNames[os] ?? os
}

export function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}
