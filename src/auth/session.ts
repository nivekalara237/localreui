import type { AuthCapabilities, Scheme } from './credentials'

/** The caller as `GET /whoami` describes it. It never holds a secret. */
export interface Identity {
  method: 'basic' | 'token' | string
  name: string
  subject: string
  scopes?: string[]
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

/** Schemes announced by the last 401, or null while no read was refused. */
let required: Scheme[] | null = null

/** Bumped on login and logout: the screens reload their data with the new credentials. */
let generation = 0

export interface SessionSnapshot {
  identity: Identity | null
  required: Scheme[] | null
  generation: number
}
let snapshot: SessionSnapshot = { identity, required, generation }

export function getAuthorization(): string | null {
  return authorization
}

export function usesCookieSession(): boolean {
  return cookieMode
}

/**
 * Applies what `/capabilities` said, before the first read. In cookie mode a header session saved by
 * an earlier page is dropped: the cookie replaces it, and a stored header would hold the password.
 */
export function configureAuth(capabilities: AuthCapabilities) {
  cookieMode = capabilities.session
  offeredSchemes = capabilities.schemes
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
  snapshot = { identity, required, generation }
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
  generation += 1
  update()
}

/** Forgets the credentials (logout, or the server refused them). */
export function endSession() {
  authorization = null
  identity = null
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
  forget()
  if (schemes.length > 0) required = schemes
  else if (offeredSchemes.length > 0) required = offeredSchemes
  else required = ['basic', 'bearer']
  update()
}
