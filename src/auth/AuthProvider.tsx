import { useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { registry } from '@/api/client'
import { SessionNotKeptError } from '@/api/errors'
import { AuthContext, type AuthState } from './context'
import { authorizationFor, type Credentials, type OidcProvider } from './credentials'
import {
  endSession,
  getCsrfToken,
  getSnapshot,
  issuerLogoutProvider,
  setLogoutOutcome,
  startSession,
  subscribe,
  usesCookieSession,
} from './session'

/**
 * Verifies credentials against the server before keeping anything, so a typo never becomes a session.
 * Header mode: `/whoami` checks the header, kept for the next reads. Cookie mode: `POST /auth/session`
 * exchanges it for a cookie, and the header is not kept.
 */
async function login(credentials: Credentials): Promise<void> {
  const authorization = authorizationFor(credentials)
  if (usesCookieSession()) {
    await registry.openSession(authorization)
    await confirmCookieSession()
    return
  }
  startSession(authorization, await registry.whoami(authorization))
}

/**
 * After a cookie login: the answer does not prove the browser kept the cookie (WebKit drops a Secure
 * cookie over http), so `/whoami` is asked again with it before the session counts.
 */
async function confirmCookieSession(): Promise<void> {
  const identity = await registry.currentSession()
  if (!identity) throw new SessionNotKeptError()
  startSession(null, identity)
}

/** The form login of an OIDC issuer (`selfLogin`). The password is not kept once sent. */
async function loginWithProvider(provider: OidcProvider, username: string, password: string): Promise<void> {
  await registry.providerLogin(provider, username, password)
  await confirmCookieSession()
}

/**
 * The redirect login of an OIDC issuer: a full-page navigation, not a fetch. The server sends the
 * person back to `returnTo` with the session cookie, or with `?login_error=`.
 */
function redirectToProvider(provider: OidcProvider, returnTo: string) {
  window.location.assign(registry.providerRedirectUrl(provider, returnTo))
}

/**
 * Ends the session. An OIDC session whose issuer offers a logout ends at both, the registry and the
 * issuer: the page leaves for the issuer and comes back to `returnTo`. `localOnly` skips the issuer
 * (after it refused). Cookie mode: the server must drop the session first; when it cannot be reached
 * the session stays as it is, since the cookie would still open the registry.
 */
async function logout(returnTo = '/', localOnly = false): Promise<void> {
  const provider = localOnly ? null : issuerLogoutProvider()
  const csrfToken = getCsrfToken()
  if (provider && csrfToken) {
    registry.logoutAtProvider(provider, csrfToken, returnTo)
    return
  }
  setLogoutOutcome(null)
  if (usesCookieSession()) {
    try {
      await registry.closeSession()
    } catch {
      return
    }
  }
  endSession()
}

const dismissLogoutOutcome = () => setLogoutOutcome(null)

/** Exposes the read session (src/auth/session.ts) to the screens. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { identity, required, generation, loginError, logoutOutcome } = useSyncExternalStore(subscribe, getSnapshot)
  const value = useMemo<AuthState>(
    () => ({
      identity,
      required,
      generation,
      loginError,
      logoutOutcome,
      login,
      loginWithProvider,
      redirectToProvider,
      logout,
      dismissLogoutOutcome,
    }),
    [identity, required, generation, loginError, logoutOutcome],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
