import { createContext, useContext } from 'react'
import type { Credentials, Scheme } from './credentials'
import type { Identity } from './session'

export interface AuthState {
  /** The logged-in caller, or null (public reads, or not logged in yet). */
  identity: Identity | null
  /** Schemes to offer when a read was refused (401); null while reads work without login. */
  required: Scheme[] | null
  /** Changes on login and logout: a key that remounts the pages so they read again. */
  generation: number
  /** Checks the credentials with `GET /whoami`, then keeps them in memory. Rejects when refused. */
  login: (credentials: Credentials) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth outside AuthProvider')
  return value
}
