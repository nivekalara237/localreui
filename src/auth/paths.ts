// Pure helpers for the login routes: no React, no import, so `node --test` runs them as is.

/** The server refuses a longer `return_to` (400 invalid return_to). */
export const MAX_RETURN_PATH = 2048

/** Path of the login page, inside the interface (without the base path). */
export const LOGIN_PATH = '/login'

/** Query parameters that belong to the login or logout itself and must not survive a return. */
const LOGIN_PARAMETERS = ['login_error', 'next', 'logout', 'logout_error']

/**
 * A path inside the interface that is safe to go back to: it starts with a single "/", stays on this
 * site (no `//host`, no `/\host`), is not the login page, and fits in `return_to`. Anything else gives "/".
 */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/'
  if (value.length > MAX_RETURN_PATH || [...value].some((char) => char.charCodeAt(0) < 0x20 || char === '\u007f')) return '/'
  const pathname = value.split(/[?#]/)[0]
  if (pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`)) return '/'
  return value
}

/** `search` without the login parameters, "" when nothing is left. */
export function withoutLoginParameters(search: string): string {
  const params = new URLSearchParams(search)
  for (const name of LOGIN_PARAMETERS) params.delete(name)
  const rest = params.toString()
  return rest ? `?${rest}` : ''
}

/**
 * The current page as the server's `return_to` expects it: the path inside the interface (base path
 * removed), with its query and fragment, without the login parameters.
 */
export function currentReturnPath(location: { pathname: string; search: string; hash: string }, basePath: string): string {
  let pathname = location.pathname
  if (basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))) pathname = pathname.slice(basePath.length) || '/'
  return safeReturnPath(pathname + withoutLoginParameters(location.search) + location.hash)
}

/** The outcomes the server reports in `?login_error=` after an OIDC redirect. */
export type LoginErrorCode = 'denied' | 'expired' | 'failed'

/** Reads `login_error`; an unknown code reads as `failed`, an absent one as null. */
export function readLoginError(search: string): LoginErrorCode | null {
  const code = new URLSearchParams(search).get('login_error')
  if (code === null) return null
  return code === 'denied' || code === 'expired' ? code : 'failed'
}

/**
 * The outcome of a logout at the OIDC issuer: `?logout=done` (signed out of the registry and the
 * issuer) or `?logout_error=` (refused: the session is still open). Null when neither is there.
 */
export type LogoutOutcome = 'done' | 'failed'

export function readLogoutOutcome(search: string): LogoutOutcome | null {
  const params = new URLSearchParams(search)
  if (params.has('logout_error')) return 'failed'
  return params.get('logout') === 'done' ? 'done' : null
}
