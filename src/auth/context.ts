import { createContext, useContext } from 'react'
import type { Credentials, OidcProvider, Scheme } from './credentials'
import type { LoginErrorCode, LogoutOutcome } from './paths'
import type { Identity } from './session'

export interface AuthState {
  /** The logged-in caller, or null (public reads, or not logged in yet). */
  identity: Identity | null
  /** Schemes to offer when a read was refused (401); null while reads work without login. */
  required: Scheme[] | null
  /** Changes on login and logout: a key that remounts the pages so they read again. */
  generation: number
  /** Outcome of a failed OIDC redirect, until the next login. */
  loginError: LoginErrorCode | null
  /** Outcome of a logout at the OIDC issuer, until dismissed or the next login. */
  logoutOutcome: LogoutOutcome | null
  /** Checks the credentials with the server, then opens the session. Rejects when refused. */
  login: (credentials: Credentials) => Promise<void>
  /** Form login of an OIDC issuer. Rejects when refused. */
  loginWithProvider: (provider: OidcProvider, username: string, password: string) => Promise<void>
  /** Leaves the page for the issuer's login; it comes back to `returnTo`. */
  redirectToProvider: (provider: OidcProvider, returnTo: string) => void
  /**
   * Ends the session, also at the OIDC issuer when it offers a logout (the page then leaves and comes
   * back to `returnTo`). `localOnly`: the registry only. Never rejects.
   */
  logout: (returnTo?: string, localOnly?: boolean) => Promise<void>
  dismissLogoutOutcome: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth outside AuthProvider')
  return value
}
