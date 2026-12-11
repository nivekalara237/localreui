import { apiBase, useMock } from '@/config'
import { NotFoundError, RegistryUnavailableError } from './errors'
import { mockClient } from './mock'
import type { ProductIndex, ProductSummary, Release } from './types'

export interface RegistryClient {
  listProducts(): Promise<ProductSummary[]>
  getIndex(product: string): Promise<ProductIndex>
  getRelease(product: string, version: string): Promise<Release>
}

async function get<T>(path: string): Promise<T> {
  const url = apiBase + path
  let response: Response
  try {
    response = await fetch(url)
  } catch {
    throw new RegistryUnavailableError(url)
  }
  if (response.status === 404) throw new NotFoundError(path)
  if (!response.ok) throw new RegistryUnavailableError(url, response.status)
  return await response.json() as Promise<T>
}

const part = encodeURIComponent

const httpClient: RegistryClient = {
  listProducts: () => get('/products'),
  getIndex: (product) => get(`/${part(product)}/index`),
  getRelease: (product, version) => get(`/${part(product)}/releases/${part(version)}`),
}

export const registry: RegistryClient = useMock ? mockClient : httpClient
