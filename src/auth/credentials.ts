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

/**
 * Who published a release: `basic:<user>` for a user, a 12-hex `token_id` for the upload token,
 * `oauth2:<issuer name>:<subject>` for an OAuth2 or OIDC account (the subject may hold ":" itself).
 */
export type Publisher =
  | { kind: 'user'; name: string }
  | { kind: 'token'; id: string }
  | { kind: 'account'; issuer: string; subject: string }
  | { kind: 'unknown'; value: string }

export function describePublisher(publishedBy: string): Publisher {
  if (publishedBy.startsWith('basic:') && publishedBy.length > 'basic:'.length)
    return { kind: 'user', name: publishedBy.slice('basic:'.length) }
  const account = /^oauth2:([^:]+):(.+)$/.exec(publishedBy)
  if (account) return { kind: 'account', issuer: account[1], subject: account[2] }
  if (/^[0-9a-f]{12}$/.test(publishedBy)) return { kind: 'token', id: publishedBy }
  return { kind: 'unknown', value: publishedBy }
}

/** One OIDC issuer of `GET /capabilities` (`auth.oidc[]`), in the order of the server's configuration. */
export interface OidcProvider {
  name: string
  /** Text of the button and title of the form. */
  label: string
  /** The person logs in at the issuer: a full-page navigation to `login`. */
  redirect: boolean
  /** The interface may send a user name and password to `login` (JSON). */
  selfLogin: boolean
  /** Path of the login route, relative to the API URL (`/auth/oidc/keycloak/login`). */
  login: string
  /** Path of the logout at the issuer (`/auth/oidc/keycloak/logout`), when the issuer offers one. */
  logout?: string
}

/** How the server lets a browser read, from the `auth` part of `GET /capabilities`. */
export interface AuthCapabilities {
  /** Login schemes the server has configured, in its order. Empty when it says nothing. */
  schemes: Scheme[]
  /** True when the server opens read sessions (`POST /auth/session`); false keeps the header login. */
  session: boolean
  /** OIDC issuers; empty without `auth.type: oidc`. Only usable with `session`. */
  oidc: OidcProvider[]
}

/**
 * A path from the API root, nothing else: the interface navigates there, so a value from the server
 * must never turn into another host (`//evil.example`, `https://…`, `/\\evil`).
 */
const isApiPath = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\/[A-Za-z0-9._~%!$&'()*+,;=:@/-]*$/.test(value) &&
  !value.startsWith('//') &&
  !value.includes('/../') &&
  value.length <= 512

/** Reads `auth.oidc`: an entry without a valid name, login path or way to log in is skipped. */
function readOidcProviders(value: unknown): OidcProvider[] {
  if (!Array.isArray(value)) return []
  const providers: OidcProvider[] = []
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue
    const { name, label, redirect, selfLogin, login, logout } = entry as Record<string, unknown>
    if (typeof name !== 'string' || name === '' || !isApiPath(login)) continue
    if (redirect !== true && selfLogin !== true) continue
    if (providers.some((provider) => provider.name === name)) continue
    const text = typeof label === 'string' && label.trim() !== '' ? label.trim() : name
    providers.push({
      name,
      label: text,
      redirect: redirect === true,
      selfLogin: selfLogin === true,
      login,
      ...(isApiPath(logout) ? { logout } : {}),
    })
  }
  return providers
}

/**
 * The issuer of an OIDC session, from the subject `/whoami` gives (`oauth2:<name>:<sub>`), or null
 * for any other subject. Only the first two colons separate: the issuer's subject may hold more.
 */
export function sessionIssuerName(subject: string): string | null {
  const match = /^oauth2:([^:]+):./.exec(subject)
  return match ? match[1] : null
}

/**
 * Reads the body of `GET /capabilities`. Anything missing or malformed (an older server, a 404 page)
 * gives `{ schemes: [], session: false, oidc: [] }`: the interface then behaves as before sessions existed.
 */
export function readAuthCapabilities(body: unknown): AuthCapabilities {
  const auth = typeof body === 'object' && body !== null ? (body as { auth?: unknown }).auth : undefined
  if (typeof auth !== 'object' || auth === null) return { schemes: [], session: false, oidc: [] }
  const { schemes, session, oidc } = auth as { schemes?: unknown; session?: unknown; oidc?: unknown }
  const known: Scheme[] = []
  if (Array.isArray(schemes))
    for (const value of schemes) {
      const name = typeof value === 'string' ? value.toLowerCase() : ''
      if ((name === 'basic' || name === 'bearer') && !known.includes(name)) known.push(name)
    }
  // Every OIDC login ends in a cookie session: without one, the issuers cannot be offered.
  return { schemes: known, session: session === true, oidc: session === true ? readOidcProviders(oidc) : [] }
}

/**
 * Seconds to wait from a `Retry-After` header: a number of seconds or an HTTP date.
 * Null when absent or unreadable; never negative.
 */
export function retryAfterSeconds(header: string | null, now: number = Date.now()): number | null {
  if (!header) return null
  const value = header.trim()
  if (/^\d+$/.test(value)) return Number(value)
  const date = Date.parse(value)
  if (Number.isNaN(date)) return null
  return Math.max(0, Math.ceil((date - now) / 1000))
}

/**
 * True when `publishedBy` (release.json) names this caller: the subject `/whoami` gives
 * (`oauth2:<issuer>:<sub>`, `basic:<user>`), or the `token_id` of the upload token.
 */
export function isPublishedBy(publishedBy: string, who: { subject: string; tokenId?: string }): boolean {
  if (!publishedBy) return false
  return publishedBy === who.subject || (who.tokenId !== undefined && who.tokenId !== '' && publishedBy === who.tokenId)
}
