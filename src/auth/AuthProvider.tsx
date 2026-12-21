import { useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { registry } from '@/api/client'
import { AuthContext, type AuthState } from './context'
import { authorizationFor, type Credentials } from './credentials'
import { endSession, getSnapshot, startSession, subscribe } from './session'

/** Verifies credentials against the server before keeping them, so a typo never becomes a session. */
async function login(credentials: Credentials): Promise<void> {
  const authorization = authorizationFor(credentials)
  const identity = await registry.whoami(authorization)
  startSession(authorization, identity)
}

/** Exposes the read session (src/auth/session.ts) to the screens. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { identity, required, generation } = useSyncExternalStore(subscribe, getSnapshot)
  const value = useMemo<AuthState>(() => ({ identity, required, generation, login, logout: endSession }), [identity, required, generation])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
