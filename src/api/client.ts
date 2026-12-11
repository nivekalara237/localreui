import { apiBase, resolveUrl, useMock } from '@/config'
import { BadRequestError, NotFoundError, RegistryUnavailableError } from './errors'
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

async function get<T>(path: string): Promise<T> {
  const url = apiBase + path
  let response: Response
  try {
    response = await fetch(url, { headers: { Accept: 'application/json' } })
  } catch {
    throw new RegistryUnavailableError(url)
  }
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

async function getText(fileUrl: string): Promise<string> {
  const url = resolveUrl(fileUrl)
  let response: Response
  try {
    response = await fetch(url)
  } catch {
    throw new RegistryUnavailableError(url)
  }
  if (response.status === 404) throw new NotFoundError(fileUrl)
  if (!response.ok) throw new RegistryUnavailableError(url, response.status)
  return response.text()
}

const part = encodeURIComponent

const httpClient: RegistryClient = {
  listProducts: () => get('/products'),
  searchProducts: (params) => get(`/products/search?${params}`),
  getIndex: (product) => get(`/${part(product)}/index`),
  getRelease: (product, version) => get(`/${part(product)}/releases/${part(version)}`),
  getText,
}

export const registry: RegistryClient = useMock ? mockClient : httpClient
