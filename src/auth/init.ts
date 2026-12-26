import { registry } from '@/api/client'
import { readLoginError, readLogoutOutcome } from './paths'
import { configureAuth, endSession, resumeSession, setLoginError, setLogoutOutcome, usesCookieSession } from './session'

/** Removes query parameters from the address bar, so a reload does not act on them again. */
function dropParameters(names: string[]) {
  const params = new URLSearchParams(window.location.search)
  for (const name of names) params.delete(name)
  const search = params.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`)
}

/** Reads `?login_error=` (the server's answer to a failed OIDC redirect, on any page). */
function takeLoginError() {
  const code = readLoginError(window.location.search)
  if (code === null) return
  dropParameters(['login_error'])
  setLoginError(code)
}

/**
 * Reads the server's answer to a logout at the OIDC issuer. `done`: the session is over at both, so
 * nothing local is kept. `failed`: the session is still open, the screens offer the local logout.
 */
function takeLogoutOutcome() {
  const outcome = readLogoutOutcome(window.location.search)
  if (outcome === null) return
  dropParameters(['logout', 'logout_error'])
  if (outcome === 'done') endSession()
  setLogoutOutcome(outcome)
}

/**
 * Asks the server how a browser logs in (`GET /capabilities`), before the first read. In cookie mode,
 * a session of an earlier visit is picked up without blocking the first screen. Never rejects.
 */
export async function initAuth(): Promise<void> {
  configureAuth(await registry.authCapabilities())
  if (!usesCookieSession()) return
  takeLoginError()
  takeLogoutOutcome()
  void registry.currentSession().then((identity) => {
    if (identity) resumeSession(identity)
  })
}
