// Pure helpers for the read credentials: no React, no import, so `node --test` runs them as is.

/** The authentication schemes the server may announce in `WWW-Authenticate`. */
export type Scheme = 'basic' | 'bearer'

/** What the user typed in the login form. Kept in memory only, never in storage or a URL. */
export type Credentials = { scheme: 'basic'; username: string; password: string } | { scheme: 'bearer'; token: string }

/**
 * Reads the schemes of a `WWW-Authenticate` header, in the server's order, without duplicates.
 * `Basic realm="Local Registry", charset="UTF-8", Bearer` gives `['basic', 'bearer']`.
 * Quoted parameter values are skipped, so a realm named "Bearer" announces nothing.
 */
export function parseSchemes(header: string | null): Scheme[] {
  if (!header) return []
  const unquoted = header.replace(/"(?:[^"\\]|\\.)*"/g, '""')
  const schemes: Scheme[] = []
  // A scheme starts the header or follows a comma, and is not followed by "=" (that is a parameter).
  for (const match of unquoted.matchAll(/(?:^|,)\s*([A-Za-z][\w.+-]*)(?=\s+[^=\s]|\s*,|\s*$)/g)) {
    const name = match[1].toLowerCase()
    if ((name === 'basic' || name === 'bearer') && !schemes.includes(name)) schemes.push(name)
  }
  return schemes
}

/** Basic forbids ":" in the user name: the server would cut the name there. */
export const isValidUsername = (username: string) => username.length > 0 && !username.includes(':')

/** `Basic base64(user:password)`, the pair encoded in UTF-8 (RFC 7617, charset="UTF-8"). */
export function basicAuthorization(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `Basic ${btoa(binary)}`
}

/** The value of the `Authorization` header for these credentials. */
export function authorizationFor(credentials: Credentials): string {
  return credentials.scheme === 'basic'
    ? basicAuthorization(credentials.username, credentials.password)
    : `Bearer ${credentials.token.trim()}`
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * True when credentials would travel in clear text: an `http:` API on another machine.
 * `apiUrl` may be a path (`/api`): it is then resolved against the page.
 */
export function isInsecureTransport(apiUrl: string, pageUrl: string): boolean {
  try {
    const url = new URL(apiUrl, pageUrl)
    return url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname) && !url.hostname.endsWith('.localhost')
  } catch {
    return false
  }
}

/** Who published a release: `basic:<user>` for a user, a 12-hex `token_id` for the upload token. */
export type Publisher = { kind: 'user'; name: string } | { kind: 'token'; id: string } | { kind: 'unknown'; value: string }

export function describePublisher(publishedBy: string): Publisher {
  if (publishedBy.startsWith('basic:') && publishedBy.length > 'basic:'.length)
    return { kind: 'user', name: publishedBy.slice('basic:'.length) }
  if (/^[0-9a-f]{12}$/.test(publishedBy)) return { kind: 'token', id: publishedBy }
  return { kind: 'unknown', value: publishedBy }
}
