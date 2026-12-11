import type { MessageKey } from '@/i18n/messages/en'

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso))
}

const units = {
  en: { mb: 'MB', kb: 'KB' },
  fr: { mb: 'Mo', kb: 'Ko' },
}

export function formatSize(bytes: number, locale: keyof typeof units): string {
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const { mb, kb } = units[locale]
  return bytes >= 1048576 ? `${number.format(bytes / 1048576)} ${mb}` : `${number.format(bytes / 1024)} ${kb}`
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
