import { parseSchemes, readAuthCapabilities, retryAfterSeconds, type AuthCapabilities, type OidcProvider } from '@/auth/credentials'
import { getAuthorization, getCsrfToken, rememberCsrfToken, signalUnauthorized, usesCookieSession, type Identity } from '@/auth/session'
import { apiBase, isRegistryUrl, resolveUrl, useMock } from '@/config'
import {
  AuthDisabledError,
  BadRequestError,
  HttpsRequiredError,
  NotFoundError,
  OriginRefusedError,
  ProviderUnavailableError,
  RegistryUnavailableError,
  TooManyAttemptsError,
  UnauthorizedError,
  WriteRefusedError,
} from './errors'
import { mockClient } from './mock'
import type { ProductIndex, ProductSummary, Release, ReleaseSearchPage, SearchPage } from './types'

export interface RegistryClient {
  listProducts(): Promise<ProductSummary[]>
  /** `GET /products/search`; `params` is built by `apiParams()`. */
  searchProducts(params: URLSearchParams): Promise<SearchPage>
  /**
   * `GET /releases/search?publishedBy=`: the versions one caller published, newest first. A server
   * older than this route answers 405 or 404 (NotFoundError, RegistryUnavailableError with status 405).
   */
  searchReleases(params: URLSearchParams): Promise<ReleaseSearchPage>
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
   * cookie the page cannot read. Rejects with UnauthorizedError, TooManyAttemptsError, HttpsRequiredError,
   * OriginRefusedError (403) or RegistryUnavailableError.
   */
  openSession(authorization: string): Promise<Identity>
  /** Cookie mode: `DELETE /auth/session`. Rejects when the server could not be reached. */
  closeSession(): Promise<void>
  /**
   * Cookie mode: the form login of an OIDC issuer (`selfLogin`), `POST <provider.login>` with JSON.
   * Same answers as openSession, plus ProviderUnavailableError (502).
   */
  providerLogin(provider: OidcProvider, username: string, password: string): Promise<Identity>
  /** Address of the redirect login of an OIDC issuer, back to `returnTo` (a path of the interface). */
  providerRedirectUrl(provider: OidcProvider, returnTo: string): string
  /**
   * Cookie mode: ends the session at the registry and at the OIDC issuer (`POST <provider.logout>`), as a
   * full-page form submission. The server sends the person back to `returnTo` with `?logout=done` or
   * `?logout_error=`. The anti-CSRF token travels in the form body only.
   */
  logoutAtProvider(provider: OidcProvider, csrfToken: string, returnTo: string): void
  /** Writes of the publish flow, with the session cookie and its anti-CSRF token (cookie mode only). */
  uploads: UploadClient
}

/** A file once staged: `PUT …/files/{name}`, or the completion of a large file upload. */
export interface StagedAnswer {
  name: string
  size: number
  sha256: string
}

/** A large file upload, announced with `POST …/uploads`. */
export interface UploadSession {
  uploadId: string
  partSize: number
  partsCount: number
}

/**
 * The publish routes of the server. Every call rejects with WriteRefusedError (the server's answer,
 * 401 when the session is over) or RegistryUnavailableError (no answer), or an AbortError.
 */
export interface UploadClient {
  /** `PUT /{product}/artifacts/{version}/files/{name}`, with `X-Checksum-Sha256` when the sha256 is known. */
  putFile(product: string, version: string, name: string, body: Blob, sha256: string | null, signal: AbortSignal): Promise<StagedAnswer>
  /** `POST …/uploads`: announces a large file. */
  startUpload(product: string, version: string, name: string, size: number, signal: AbortSignal): Promise<UploadSession>
  /** `PUT …/uploads/{id}/parts/{n}` with the sha256 of the part. */
  putPart(product: string, version: string, uploadId: string, part: number, body: Blob, sha256: string, signal: AbortSignal): Promise<void>
  /** `POST …/uploads/{id}/complete` with the sha256 of the whole file. */
  completeUpload(product: string, version: string, uploadId: string, sha256: string, signal: AbortSignal): Promise<StagedAnswer>
  /** `DELETE …/uploads/{id}`: drops the parts received. Never rejects. */
  cancelUpload(product: string, version: string, uploadId: string): Promise<void>
  /** `POST …/publish`, `?latest=true` to make it the latest version. */
  publish(product: string, version: string, latest: boolean, signal: AbortSignal): Promise<void>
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

/**
 * The caller of a session answer (`/whoami`, a login), without its anti-CSRF token: the token stays in
 * src/auth/session.ts and never reaches the screens.
 */
function sessionIdentity(body: Identity & { csrfToken?: unknown }): Identity {
  const { csrfToken, ...identity } = body
  rememberCsrfToken(csrfToken)
  return identity
}

async function currentSession(): Promise<Identity | null> {
  try {
    const response = await fetch(`${apiBase}/whoami`, {
      ...cookieRequest({ headers: new Headers({ Accept: 'application/json' }) }),
      cache: 'no-store',
    })
    return response.ok ? sessionIdentity(await response.json()) : null
  } catch {
    return null
  }
}

/**
 * Sends a login that opens a cookie session (`POST /auth/session` or an OIDC form login) and reads the
 * answer. Not through send(): a 401 here is a wrong password, not the end of a session.
 */
async function postLogin(url: string, headers: Headers, body?: string): Promise<Identity> {
  headers.set('Accept', 'application/json')
  let response: Response
  try {
    response = await fetch(url, { ...cookieRequest({ method: 'POST', headers }), body, cache: 'no-store' })
  } catch {
    throw new RegistryUnavailableError(url)
  }
  if (response.status === 401) throw new UnauthorizedError(parseSchemes(response.headers.get('WWW-Authenticate')))
  if (response.status === 403) throw new OriginRefusedError()
  if (response.status === 429) throw new TooManyAttemptsError(retryAfterSeconds(response.headers.get('Retry-After')))
  if (response.status === 400) throw new HttpsRequiredError()
  if (response.status === 502) throw new ProviderUnavailableError()
  if (!response.ok) throw new RegistryUnavailableError(url, response.status)
  try {
    return sessionIdentity(await response.json())
  } catch {
    throw new RegistryUnavailableError(url, response.status)
  }
}

const openSession = (authorization: string) => postLogin(`${apiBase}/auth/session`, new Headers({ Authorization: authorization }))

const providerLogin = (provider: OidcProvider, username: string, password: string) =>
  postLogin(`${apiBase}${provider.login}`, new Headers({ 'Content-Type': 'application/json' }), JSON.stringify({ username, password }))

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

/**
 * Builds and submits a hidden form: the browser leaves the page for the issuer. A form, not a fetch,
 * since the issuer must show its own pages; the server checks the Origin header and the token.
 */
function logoutAtProvider(provider: OidcProvider, csrfToken: string, returnTo: string) {
  if (!provider.logout) return
  const form = document.createElement('form')
  form.method = 'POST'
  form.action = `${apiBase}${provider.logout}`
  form.hidden = true
  for (const [name, value] of [
    ['csrf_token', csrfToken],
    ['return_to', returnTo],
  ]) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.appendChild(input)
  }
  document.body.appendChild(form)
  form.submit()
}

const part = encodeURIComponent

/** The 403 the server answers to a cookie write without (or with a stale) anti-CSRF token. */
const isCsrfRefusal = (status: number, message: string) => status === 403 && message.includes('X-CSRF-Token')

/**
 * A write to the registry with the session cookie and its anti-CSRF token (`X-CSRF-Token`), never
 * with `Authorization`. On a 403 about the token, `/whoami` is asked once for the current one and the
 * request is sent once more. The token is never logged; errors carry the server's message only.
 */
async function write(
  method: 'PUT' | 'POST' | 'DELETE',
  path: string,
  body: BodyInit | null,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<Response> {
  const url = apiBase + path
  const attempt = async () => {
    const sent = new Headers(headers)
    const csrfToken = getCsrfToken()
    if (csrfToken) sent.set('X-CSRF-Token', csrfToken)
    try {
      return await fetch(url, { ...cookieRequest({ method, headers: sent }), body, signal, cache: 'no-store' })
    } catch (error) {
      if (signal?.aborted) throw error
      throw new RegistryUnavailableError(url)
    }
  }
  let response = await attempt()
  if (response.status === 403) {
    const message = await errorMessage(response.clone())
    if (isCsrfRefusal(response.status, message)) {
      await currentSession()
      response = await attempt()
    }
  }
  if (!response.ok) {
    if (response.status >= 500 && response.status !== 507) throw new RegistryUnavailableError(url, response.status)
    throw new WriteRefusedError(response.status, await errorMessage(response))
  }
  return response
}

/** Reads a JSON answer of a write; a body that is not JSON reads as an unavailable server. */
async function writeAnswer<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T
  } catch {
    throw new RegistryUnavailableError(response.url, response.status)
  }
}

const versionPath = (product: string, version: string) => `/${part(product)}/artifacts/${part(version)}`
const JSON_BODY = { 'Content-Type': 'application/json' }

const httpUploads: UploadClient = {
  async putFile(product, version, name, body, sha256, signal) {
    const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' }
    if (sha256) headers['X-Checksum-Sha256'] = sha256
    return writeAnswer(await write('PUT', `${versionPath(product, version)}/files/${part(name)}`, body, headers, signal))
  },
  async startUpload(product, version, name, size, signal) {
    const response = await write('POST', `${versionPath(product, version)}/uploads`, JSON.stringify({ name, size }), JSON_BODY, signal)
    const answer = await writeAnswer<{ upload_id: string; part_size: number; parts_count: number }>(response)
    return { uploadId: answer.upload_id, partSize: answer.part_size, partsCount: answer.parts_count }
  },
  async putPart(product, version, uploadId, number, body, sha256, signal) {
    const headers = { 'Content-Type': 'application/octet-stream', 'X-Checksum-Sha256': sha256 }
    await write('PUT', `${versionPath(product, version)}/uploads/${part(uploadId)}/parts/${number}`, body, headers, signal)
  },
  async completeUpload(product, version, uploadId, sha256, signal) {
    const path = `${versionPath(product, version)}/uploads/${part(uploadId)}/complete`
    return writeAnswer(await write('POST', path, JSON.stringify({ sha256 }), JSON_BODY, signal))
  },
  async cancelUpload(product, version, uploadId) {
    try {
      await write('DELETE', `${versionPath(product, version)}/uploads/${part(uploadId)}`, null, {})
    } catch {
      /* the session expires on its own on the server */
    }
  },
  async publish(product, version, latest, signal) {
    await write('POST', `${versionPath(product, version)}/publish${latest ? '?latest=true' : ''}`, null, {}, signal)
  },
}

const httpClient: RegistryClient = {
  listProducts: () => get('/products'),
  searchProducts: (params) => get(`/products/search?${params}`),
  searchReleases: (params) => get(`/releases/search?${params}`),
  getIndex: (product) => get(`/${part(product)}/index`),
  getRelease: (product, version) => get(`/${part(product)}/releases/${part(version)}`),
  getText: async (url) => (await getFile(url)).text(),
  getBlob: async (url) => (await getFile(url)).blob(),
  whoami,
  authCapabilities,
  currentSession,
  openSession,
  closeSession,
  providerLogin,
  providerRedirectUrl: (provider, returnTo) => `${apiBase}${provider.login}?return_to=${encodeURIComponent(returnTo)}`,
  logoutAtProvider,
  uploads: httpUploads,
}

export const registry: RegistryClient = useMock ? mockClient : httpClient
