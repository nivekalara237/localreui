import type { Scheme } from './credentials'

/** The caller as `GET /whoami` describes it. It never holds a secret. */
export interface Identity {
  method: 'basic' | 'token' | string
  name: string
  subject: string
  scopes?: string[]
  tokenId?: string
}

/**
 * The read session lives in this module, never in a cookie or a URL, and is never logged.
 * A Basic session is also kept in sessionStorage, so a reload does not ask for the password again;
 * it ends with the tab. A token session stays in memory only: the token is usually the upload
 * token, which never goes to the browser storage (rule 7).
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

/** Keeps credentials that `/whoami` accepted. */
export function startSession(header: string, who: Identity) {
  authorization = header
  identity = who
  if (header.startsWith('Basic ')) save({ authorization: header, identity: who })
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
 * Called by the API client on a 401. Credentials that were sent are no longer valid
 * (password changed, user removed): they are dropped and the login screen comes back.
 */
export function signalUnauthorized(schemes: Scheme[]) {
  authorization = null
  identity = null
  forget()
  required = schemes.length > 0 ? schemes : ['basic', 'bearer']
  update()
}
