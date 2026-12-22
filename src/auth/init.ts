import { registry } from '@/api/client'
import { configureAuth, resumeSession, usesCookieSession } from './session'

/**
 * Asks the server how a browser logs in (`GET /capabilities`), before the first read. In cookie mode,
 * a session of an earlier visit is picked up without blocking the first screen. Never rejects.
 */
export async function initAuth(): Promise<void> {
  configureAuth(await registry.authCapabilities())
  if (!usesCookieSession()) return
  void registry.currentSession().then((identity) => {
    if (identity) resumeSession(identity)
  })
}
