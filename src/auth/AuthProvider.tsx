import { useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { registry } from '@/api/client'
import { SessionNotKeptError } from '@/api/errors'
import { AuthContext, type AuthState } from './context'
import { authorizationFor, type Credentials } from './credentials'
import { endSession, getSnapshot, startSession, subscribe, usesCookieSession } from './session'

/**
 * Verifies credentials against the server before keeping anything, so a typo never becomes a session.
 * Header mode: `/whoami` checks the header, kept for the next reads. Cookie mode: `POST /auth/session`
 * exchanges it for a cookie, and the header is not kept.
 */
async function login(credentials: Credentials): Promise<void> {
  const authorization = authorizationFor(credentials)
  if (usesCookieSession()) {
    await registry.openSession(authorization)
    // The answer does not prove the browser kept the cookie: ask again with it.
    const identity = await registry.currentSession()
    if (!identity) throw new SessionNotKeptError()
    startSession(null, identity)
    return
  }
  startSession(authorization, await registry.whoami(authorization))
}

/**
 * Ends the session. Cookie mode: the server must drop it first; when it cannot be reached the
 * session stays as it is, since the cookie would still open the registry.
 */
async function logout(): Promise<void> {
  if (usesCookieSession()) {
    try {
      await registry.closeSession()
    } catch {
      return
    }
  }
  endSession()
}

/** Exposes the read session (src/auth/session.ts) to the screens. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { identity, required, generation } = useSyncExternalStore(subscribe, getSnapshot)
  const value = useMemo<AuthState>(() => ({ identity, required, generation, login, logout }), [identity, required, generation])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
