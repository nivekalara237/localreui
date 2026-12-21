import { parseSchemes } from '@/auth/credentials'
import { getAuthorization, signalUnauthorized, type Identity } from '@/auth/session'
import { apiBase, isRegistryUrl, resolveUrl, useMock } from '@/config'
import { AuthDisabledError, BadRequestError, NotFoundError, RegistryUnavailableError, UnauthorizedError } from './errors'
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
 * fetch with the read credentials of the session, when there are some and `url` is the registry's.
 * The header is never logged, and errors carry the URL only (which never holds a secret).
 */
async function send(url: string, accept?: string): Promise<Response> {
  const headers = new Headers()
  if (accept) headers.set('Accept', accept)
  const authorization = getAuthorization()
  if (authorization && isRegistryUrl(url)) headers.set('Authorization', authorization)
  let response: Response
  try {
    response = await fetch(url, { headers })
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

const part = encodeURIComponent

const httpClient: RegistryClient = {
  listProducts: () => get('/products'),
  searchProducts: (params) => get(`/products/search?${params}`),
  getIndex: (product) => get(`/${part(product)}/index`),
  getRelease: (product, version) => get(`/${part(product)}/releases/${part(version)}`),
  getText: async (url) => (await getFile(url)).text(),
  getBlob: async (url) => (await getFile(url)).blob(),
  whoami,
}

export const registry: RegistryClient = useMock ? mockClient : httpClient
