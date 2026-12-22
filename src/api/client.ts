import { parseSchemes, readAuthCapabilities, retryAfterSeconds, type AuthCapabilities } from '@/auth/credentials'
import { getAuthorization, signalUnauthorized, usesCookieSession, type Identity } from '@/auth/session'
import { apiBase, isRegistryUrl, resolveUrl, useMock } from '@/config'
import {
  AuthDisabledError,
  BadRequestError,
  HttpsRequiredError,
  NotFoundError,
  RegistryUnavailableError,
  TooManyAttemptsError,
  UnauthorizedError,
} from './errors'
import { mockClient } from './mock'
import type { ProductIndex, ProductSummary, Release, SearchPage } from './types'

export interface RegistryClient {
  listProducts(): Promise<ProductSummary[]>
  /** `GET /products/search`; `params` is built by `apiParams()`. */
  searchProducts(params: URLSearchParams): Promise<SearchPage>
  getIndex(product: string): Promise<ProductIndex>
  /** `version` must be exact: callers resolve `latest` from the index first. */
  getRelease(product: string, version: string): Promise<Release>
  /** Text content of a published file, from its `url` in release.json. */
  getText(url: string): Promise<string>
  /** Published file as a Blob, for a download behind credentials (a link cannot send them). */
  getBlob(url: string): Promise<Blob>
  /**
   * `GET /whoami` with the given `Authorization` value, to check credentials before keeping them.
   * Rejects with UnauthorizedError (refused), AuthDisabledError (403) or RegistryUnavailableError.
   */
  whoami(authorization: string): Promise<Identity>
  /**
   * The `auth` part of `GET /capabilities` (public route). Never rejects: an older server, a 404 or
   * no answer give the header login, as before sessions existed.
   */
  authCapabilities(): Promise<AuthCapabilities>
  /** Cookie mode: `GET /whoami` with the cookie of an earlier visit. Null when there is no valid session. */
  currentSession(): Promise<Identity | null>
  /**
   * Cookie mode: `POST /auth/session` with the given `Authorization` value; the server answers with a
   * cookie the page cannot read. Rejects with UnauthorizedError, AuthDisabledError, TooManyAttemptsError,
   * HttpsRequiredError or RegistryUnavailableError.
   */
  openSession(authorization: string): Promise<Identity>
  /** Cookie mode: `DELETE /auth/session`. Rejects when the server could not be reached. */
  closeSession(): Promise<void>
}

/**
 * Sent with every call of the interface in cookie mode: the server then answers a 401 with
 * `WWW-Authenticate: Session`, which does not open the browser's own login prompt.
 */
const CLIENT_HEADER = { name: 'X-Requested-With', value: 'localreui' }

/** Options of a fetch to the registry in cookie mode: the cookie goes along, also to the API on another port. */
function cookieRequest(init: { method?: string; headers?: Headers }): RequestInit {
  const headers = init.headers ?? new Headers()
  headers.set(CLIENT_HEADER.name, CLIENT_HEADER.value)
  return { ...init, headers, credentials: 'include' }
}

/** Reads `{"error": "…"}`, the body of every error answer of the server. */
async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === 'string') return body.error
  } catch {
    /* body is not JSON */
  }
  return `HTTP ${response.status}`
}

/**
 * fetch with the read credentials of the session, only when `url` is the registry's: the header in
 * header mode, the cookie in cookie mode. Nothing is logged, and errors carry the URL only (which never
 * holds a secret).
 */
async function send(url: string, accept?: string): Promise<Response> {
  const headers = new Headers()
  if (accept) headers.set('Accept', accept)
  const toRegistry = isRegistryUrl(url)
  const authorization = getAuthorization()
  if (authorization && toRegistry) headers.set('Authorization', authorization)
  const init: RequestInit = usesCookieSession() && toRegistry ? cookieRequest({ headers }) : { headers }
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new RegistryUnavailableError(url)
  }
  if (response.status === 401) {
    // Reads are protected (--anonymous-read=false), or the sent credentials are no longer valid.
    const schemes = parseSchemes(response.headers.get('WWW-Authenticate'))
    signalUnauthorized(schemes)
    throw new UnauthorizedError(schemes)
  }
  return response
}

async function get<T>(path: string): Promise<T> {
  const url = apiBase + path
  const response = await send(url, 'application/json')
  if (response.status === 404) throw new NotFoundError(path)
  if (response.status === 400) throw new BadRequestError(await errorMessage(response))
  if (!response.ok) throw new RegistryUnavailableError(url, response.status)
  try {
    return (await response.json()) as T
  } catch {
    // An HTML page instead of JSON: usually a missing proxy in front of the API.
    throw new RegistryUnavailableError(url, response.status)
  }
}

async function getFile(fileUrl: string): Promise<Response> {
  const url = resolveUrl(fileUrl)
  const response = await send(url)
  if (response.status === 404) throw new NotFoundError(fileUrl)
  if (!response.ok) throw new RegistryUnavailableError(url, response.status)
  return response
}

async function whoami(authorization: string): Promise<Identity> {
  const url = `${apiBase}/whoami`
  let response: Response
  try {
    // Not through send(): these credentials are not the session's yet, and a 401 here is a wrong password.
    response = await fetch(url, { headers: { Accept: 'application/json', Authorization: authorization }, cache: 'no-store' })
  } catch {
    throw new RegistryUnavailableError(url)
  }
  if (response.status === 401) throw new UnauthorizedError(parseSchemes(response.headers.get('WWW-Authenticate')))
  if (response.status === 403) throw new AuthDisabledError()
  if (!response.ok) throw new RegistryUnavailableError(url, response.status)
  try {
    return (await response.json()) as Identity
  } catch {
    throw new RegistryUnavailableError(url, response.status)
  }
}

async function authCapabilities(): Promise<AuthCapabilities> {
  try {
    // Bounded: the first screen waits for this answer.
    const response = await fetch(`${apiBase}/capabilities`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) })
    return readAuthCapabilities(response.ok ? await response.json() : null)
  } catch {
    return readAuthCapabilities(null)
  }
}

async function currentSession(): Promise<Identity | null> {
  try {
    const response = await fetch(`${apiBase}/whoami`, {
      ...cookieRequest({ headers: new Headers({ Accept: 'application/json' }) }),
      cache: 'no-store',
    })
    return response.ok ? ((await response.json()) as Identity) : null
  } catch {
    return null
  }
}

async function openSession(authorization: string): Promise<Identity> {
  const url = `${apiBase}/auth/session`
  const headers = new Headers({ Accept: 'application/json', Authorization: authorization })
  let response: Response
  try {
    // Not through send(): a 401 here is a wrong password, not the end of a session.
    response = await fetch(url, { ...cookieRequest({ method: 'POST', headers }), cache: 'no-store' })
  } catch {
    throw new RegistryUnavailableError(url)
  }
  if (response.status === 401) throw new UnauthorizedError(parseSchemes(response.headers.get('WWW-Authenticate')))
  if (response.status === 403) throw new AuthDisabledError()
  if (response.status === 429) throw new TooManyAttemptsError(retryAfterSeconds(response.headers.get('Retry-After')))
  if (response.status === 400) throw new HttpsRequiredError()
  if (!response.ok) throw new RegistryUnavailableError(url, response.status)
  try {
    return (await response.json()) as Identity
  } catch {
    throw new RegistryUnavailableError(url, response.status)
  }
}

async function closeSession(): Promise<void> {
  const url = `${apiBase}/auth/session`
  let response: Response
  try {
    response = await fetch(url, { ...cookieRequest({ method: 'DELETE' }), cache: 'no-store' })
  } catch {
    throw new RegistryUnavailableError(url)
  }
  // 401: the session had already expired, which is the wanted end state.
  if (!response.ok && response.status !== 401) throw new RegistryUnavailableError(url, response.status)
}

const part = encodeURIComponent

const httpClient: RegistryClient = {
  listProducts: () => get('/products'),
  searchProducts: (params) => get(`/products/search?${params}`),
  getIndex: (product) => get(`/${part(product)}/index`),
  getRelease: (product, version) => get(`/${part(product)}/releases/${part(version)}`),
  getText: async (url) => (await getFile(url)).text(),
  getBlob: async (url) => (await getFile(url)).blob(),
  whoami,
  authCapabilities,
  currentSession,
  openSession,
  closeSession,
}

export const registry: RegistryClient = useMock ? mockClient : httpClient
