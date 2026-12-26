import type { AuthCapabilities, OidcProvider, Scheme } from './credentials'
import { sessionIssuerName } from './credentials'
import type { LoginErrorCode, LogoutOutcome } from './paths'

/** The caller as `GET /whoami` describes it. It never holds a secret. */
export interface Identity {
  method: 'basic' | 'token' | 'oauth2' | 'oidc' | string
  name: string
  subject: string
  email?: string
  /** Permissions: `read`, `publish`… */
  scopes?: string[]
  roles?: string[]
  tokenId?: string
}

/**
 * The read session lives in this module and is never logged. Two modes, chosen once at startup from
 * `GET /capabilities` (configureAuth):
 * - header mode (default, every server): the `Authorization` header is sent on each read. A Basic
 *   session is also kept in sessionStorage, so a reload does not ask for the password again; it ends
 *   with the tab. A token session stays in memory only: the token is usually the upload token, which
 *   never goes to the browser storage (rule 7). Never in a cookie or a URL.
 * - cookie mode (`auth.session: true`): the server keeps the session behind an HttpOnly cookie the
 *   page cannot read. This module then holds the identity only, never a secret, and nothing is stored.
 * The API client reads it on every request; the React provider (AuthProvider) mirrors it for the screens.
 */
const STORAGE_KEY = 'lr-auth'

interface StoredSession {
  authorization: string
  identity: Identity
}

/** The Basic session saved by an earlier page of this tab, if any and well formed. */
function restore(): StoredSession | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<StoredSession> | null
    if (typeof saved?.authorization === 'string' && saved.authorization.startsWith('Basic ') && typeof saved.identity?.name === 'string')
      return saved as StoredSession
  } catch {
    /* storage blocked, or not JSON */
  }
  forget()
  return null
}

function save(session: StoredSession) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    /* storage blocked: the session stays in memory */
  }
}

function forget() {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* storage blocked: nothing saved */
  }
}

const restored = restore()
let authorization: string | null = restored?.authorization ?? null
let identity: Identity | null = restored?.identity ?? null

type Listener = () => void
const listeners = new Set<Listener>()
const notify = () => listeners.forEach((listener) => listener())

/** True once the server announced read sessions: credentials travel as a cookie, not a header. */
let cookieMode = false

/** Login schemes from `/capabilities`, offered when a 401 names none (cookie mode answers `Session`). */
let offeredSchemes: Scheme[] = []

/** OIDC issuers from `/capabilities`, cookie mode only. */
let offeredProviders: OidcProvider[] = []

/**
 * Anti-CSRF token of the cookie session (`/whoami`, `POST /auth/session`), sent with writes. Kept in
 * this module only: never in the identity the screens see, never stored, logged or put in a URL.
 */
let csrfToken: string | null = null

/** Outcome of an OIDC redirect that failed (`?login_error=`), shown by the login page. */
let loginError: LoginErrorCode | null = null

/** Outcome of a logout at the OIDC issuer (`?logout=`, `?logout_error=`), shown until dismissed. */
let logoutOutcome: LogoutOutcome | null = null

/** Schemes announced by the last 401, or null while no read was refused. */
let required: Scheme[] | null = null

/** Bumped on login and logout: the screens reload their data with the new credentials. */
let generation = 0

export interface SessionSnapshot {
  identity: Identity | null
  required: Scheme[] | null
  generation: number
  loginError: LoginErrorCode | null
  logoutOutcome: LogoutOutcome | null
}
let snapshot: SessionSnapshot = { identity, required, generation, loginError, logoutOutcome }

export function getAuthorization(): string | null {
  return authorization
}

export function usesCookieSession(): boolean {
  return cookieMode
}

export function getCsrfToken(): string | null {
  return csrfToken
}

/** Keeps the anti-CSRF token of a session answer; the caller passes the identity on without it. */
export function rememberCsrfToken(token: unknown) {
  csrfToken = typeof token === 'string' && token !== '' ? token : null
}

/** Schemes for the Basic or token form: what a 401 asked for, else what the server offers. */
function formSchemes(asked: Scheme[]): Scheme[] {
  if (asked.length > 0) return asked
  if (offeredSchemes.length > 0) return offeredSchemes
  // An OIDC-only server: no form but the issuers'.
  return offeredProviders.length > 0 ? [] : ['basic', 'bearer']
}

/** What the login page offers. */
export function getLoginOptions(): { schemes: Scheme[]; providers: OidcProvider[] } {
  return { schemes: formSchemes(required ?? []), providers: offeredProviders }
}

/** True when a person may log in without being asked first (the "Sign in" button of the header). */
export function offersLogin(): boolean {
  return cookieMode && (offeredSchemes.length > 0 || offeredProviders.length > 0)
}

export function setLoginError(code: LoginErrorCode | null) {
  loginError = code
  update()
}

export function setLogoutOutcome(outcome: LogoutOutcome | null) {
  logoutOutcome = outcome
  update()
}

/** The OIDC issuer of the current session, as `/capabilities` describes it, or null. */
export function sessionProvider(): OidcProvider | null {
  if (!cookieMode || (identity?.method !== 'oidc' && identity?.method !== 'oauth2')) return null
  const name = sessionIssuerName(identity.subject)
  return offeredProviders.find((provider) => provider.name === name) ?? null
}

/**
 * The OIDC issuer that can also end the current session at its side (`logout` in `/capabilities`),
 * or null: not cookie mode, not an OIDC session, or an issuer without logout.
 */
export function issuerLogoutProvider(): OidcProvider | null {
  if (identity?.method !== 'oidc') return null
  const provider = sessionProvider()
  return provider?.logout ? provider : null
}

/**
 * Applies what `/capabilities` said, before the first read. In cookie mode a header session saved by
 * an earlier page is dropped: the cookie replaces it, and a stored header would hold the password.
 */
export function configureAuth(capabilities: AuthCapabilities) {
  cookieMode = capabilities.session
  offeredSchemes = capabilities.schemes
  offeredProviders = capabilities.oidc
  if (cookieMode && authorization) {
    authorization = null
    identity = null
    forget()
    update()
  }
}

/** Cookie mode: the server recognised the cookie of an earlier visit (`GET /whoami` answered 200). */
export function resumeSession(who: Identity) {
  identity = who
  if (required) {
    // A read was refused meanwhile: the pages read again now that the session is known.
    required = null
    generation += 1
  }
  update()
}

/** A stable object between changes, for useSyncExternalStore. */
export function getSnapshot(): SessionSnapshot {
  return snapshot
}

function update() {
  snapshot = { identity, required, generation, loginError, logoutOutcome }
  notify()
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Keeps credentials the server accepted. `header` is null in cookie mode: the server holds the
 * session, and only the identity is kept here.
 */
export function startSession(header: string | null, who: Identity) {
  authorization = header
  identity = who
  if (header?.startsWith('Basic ')) save({ authorization: header, identity: who })
  else forget()
  required = null
  loginError = null
  logoutOutcome = null
  generation += 1
  update()
}

/** Forgets the credentials (logout, or the server refused them). */
export function endSession() {
  authorization = null
  identity = null
  csrfToken = null
  forget()
  generation += 1
  update()
}

/**
 * Called by the API client on a 401. Credentials (header or cookie) that were sent are no longer valid
 * (password changed, user removed): they are dropped and the login screen comes back.
 */
export function signalUnauthorized(schemes: Scheme[]) {
  authorization = null
  identity = null
  csrfToken = null
  forget()
  required = formSchemes(schemes)
  update()
}
