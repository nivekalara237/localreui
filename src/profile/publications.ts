import type { RegistryClient } from '@/api/client'
import { NotFoundError, RegistryUnavailableError } from '@/api/errors'
import type { ProductIndex } from '@/api/types'
import { isPublishedBy } from '@/auth/credentials'
import type { Identity } from '@/auth/session'

export interface MyPublication {
  product: string
  displayName: string
  version: string
  publishedAt: string
  prerelease: boolean
  deprecated: boolean
}

/** How far the search goes: the registry has no filter by publisher, so it is bounded. */
export const SEARCH_BOUNDS = { products: 20, versions: 40, wanted: 5, parallel: 4 }

/** Runs `task` on every item, `parallel` at a time, in order. A failure gives null for its item. */
async function mapLimited<T, R>(items: T[], parallel: number, task: (item: T) => Promise<R>): Promise<(R | null)[]> {
  const results: (R | null)[] = new Array(items.length).fill(null)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next++
      try {
        results[index] = await task(items[index])
      } catch {
        results[index] = null
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(parallel, items.length) }, worker))
  return results
}

/** What the profile shows, and whether it comes from the bounded search (older server). */
export interface MyPublications {
  items: MyPublication[]
  bounded: boolean
}

/** The `publishedBy` value of this caller: the token id for the upload token, else the subject. */
export const publisherValue = (identity: Identity) =>
  identity.method === 'token' && identity.tokenId ? identity.tokenId : identity.subject

/** True when the error means the route does not exist on this server (older than it). */
const routeAbsent = (error: unknown) =>
  error instanceof NotFoundError || (error instanceof RegistryUnavailableError && error.status === 405)

/**
 * The latest versions this person published, newest first: `GET /releases/search?publishedBy=` in one
 * call, or, on a server older than this route, the bounded search of searchByIndexes.
 */
export async function findMyPublications(client: RegistryClient, identity: Identity): Promise<MyPublications> {
  try {
    const page = await client.searchReleases(
      new URLSearchParams({ publishedBy: publisherValue(identity), sort: '-publishedAt', limit: String(SEARCH_BOUNDS.wanted) }),
    )
    const items = page.items.map((item) => ({
      product: item.product,
      displayName: item.displayName || item.product,
      version: item.version,
      publishedAt: item.publishedAt,
      prerelease: item.prerelease,
      deprecated: item.deprecated !== false,
    }))
    return { items, bounded: false }
  } catch (error) {
    if (!routeAbsent(error)) throw error
  }
  return { items: await searchByIndexes(client, identity), bounded: true }
}

/**
 * Fallback for an older server, where only release.json says who published a version: reads the most
 * recently updated products, then the release.json of their most recent versions (SEARCH_BOUNDS),
 * newest first, and keeps the ones `publishedBy` names this caller.
 */
async function searchByIndexes(client: RegistryClient, identity: Identity): Promise<MyPublication[]> {
  const page = await client.searchProducts(new URLSearchParams({ sort: '-updatedAt', limit: String(SEARCH_BOUNDS.products) }))
  const indexes = (await mapLimited(page.items, SEARCH_BOUNDS.parallel, (item) => client.getIndex(item.product))).filter(
    (index): index is ProductIndex => index !== null,
  )
  const candidates = indexes
    .flatMap((index) =>
      index.versions.map((entry) => ({
        product: index.product,
        displayName: index.displayName || index.product,
        version: entry.version,
        publishedAt: entry.publishedAt,
        prerelease: entry.prerelease,
        deprecated: entry.deprecated,
      })),
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, SEARCH_BOUNDS.versions)

  const found: MyPublication[] = []
  // Newest first, a few at a time, until enough are found.
  for (let start = 0; start < candidates.length && found.length < SEARCH_BOUNDS.wanted; start += SEARCH_BOUNDS.parallel) {
    const batch = candidates.slice(start, start + SEARCH_BOUNDS.parallel)
    const releases = await mapLimited(batch, SEARCH_BOUNDS.parallel, (c) => client.getRelease(c.product, c.version))
    batch.forEach((candidate, i) => {
      const release = releases[i]
      if (release && found.length < SEARCH_BOUNDS.wanted && isPublishedBy(release.publishedBy, identity)) found.push(candidate)
    })
  }
  return found
}
