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
