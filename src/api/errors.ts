import type { Scheme } from '@/auth/credentials'

/** 404: the product or version does not exist, or `latest` designates nothing. */
export class NotFoundError extends Error {
  constructor(public resource: string) {
    super(`${resource} not found`)
  }
}

/** 400: invalid request; `message` is the server's, which names the invalid parameters. */
export class BadRequestError extends Error {
  constructor(message: string) {
    super(message)
  }
}

/** No response, or a 5xx answer: the server gives no detail for these. */
export class RegistryUnavailableError extends Error {
  constructor(
    public endpoint: string,
    public status?: number,
  ) {
    super(status ? `HTTP ${status}` : 'No response')
  }
}

/**
 * 401: the server needs credentials for this read (`--anonymous-read=false`), or refused the ones sent.
 * `schemes` comes from `WWW-Authenticate` and says which login to offer.
 */
export class UnauthorizedError extends Error {
  constructor(public schemes: Scheme[]) {
    super('Authentication required')
  }
}

/** 403 on `/whoami`: the server has no authentication configured, so no login can succeed. */
export class AuthDisabledError extends Error {
  constructor() {
    super('Authentication is not configured on the server')
  }
}

/** 429 on `POST /auth/session`: too many failed logins. `retryAfter` in seconds, when the server says. */
export class TooManyAttemptsError extends Error {
  constructor(public retryAfter: number | null) {
    super('Too many attempts')
  }
}

/**
 * The server opened a session but the browser did not keep it: `/whoami` right after the login does
 * not know it. WebKit (Safari, DuckDuckGo on macOS) drops a `Secure` cookie sent over `http://`.
 */
export class SessionNotKeptError extends Error {
  constructor() {
    super('The browser did not keep the session')
  }
}

/** 400 on `POST /auth/session`: the server opens sessions over https only (or on the local machine). */
export class HttpsRequiredError extends Error {
  constructor() {
    super('Sessions need https')
  }
}

/** 403 on a cookie-session login: the origin of the interface is not in the server's `cors.allowed-origins`. */
export class OriginRefusedError extends Error {
  constructor() {
    super('This origin may not log in')
  }
}

/** 502 on an OIDC form login: the identity provider did not answer. */
export class ProviderUnavailableError extends Error {
  constructor() {
    super('Identity provider unavailable')
  }
}

/**
 * A write of the publish flow refused by the server (`PUT …/files`, uploads, `POST …/publish`).
 * `message` is the server's `{"error"}`: shown as text only, never interpreted.
 */
export class WriteRefusedError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
