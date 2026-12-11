/**
 * Links come from publishers (rule 10): only http and https open.
 * Returns the normalized URL, or null for any other scheme (javascript:, data:, file:…) or an invalid URL.
 */
export function safeHttpUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

export const hostOf = (url: string) => new URL(url).host

const EMAIL = /^[^\s@<>()"?&,;%:/\\]+@[^\s@<>()"?&,;%:/\\]+\.[^\s@<>()"?&,;%:/\\]+$/

/** A plain address only, so the mailto link cannot carry headers or a body. */
export const safeEmail = (email: string | undefined) => (email && EMAIL.test(email.trim()) ? email.trim() : null)

/** Catalog link filtered on a keyword or a label. */
export const catalogFilter = (name: 'keyword' | 'label', value: string) => `/?${new URLSearchParams({ [name]: value })}`
