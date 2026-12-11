/**
 * Criteria of `GET /products/search`. The catalog URL uses the same parameter names as the API,
 * so a catalog link can be shared and its query string sent as is.
 */

export const sortOptions = ['displayName', '-displayName', '-updatedAt', 'updatedAt', 'product'] as const
export type SortOption = (typeof sortOptions)[number]
export const defaultSort: SortOption = 'displayName'

export type TriState = '' | 'true' | 'false'

export interface SearchCriteria {
  q: string
  keywords: string[]
  labels: string[]
  owner: string
  license: string
  deprecated: TriState
  prerelease: TriState
  /** `YYYY-MM-DD` */
  updatedSince: string
  sort: SortOption
}

export const emptyCriteria: SearchCriteria = {
  q: '',
  keywords: [],
  labels: [],
  owner: '',
  license: '',
  deprecated: '',
  prerelease: '',
  updatedSince: '',
  sort: defaultSort,
}

const triState = (value: string | null): TriState => (value === 'true' || value === 'false' ? value : '')
const unique = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))]

export function criteriaFromParams(params: URLSearchParams): SearchCriteria {
  const sort = params.get('sort') as SortOption | null
  return {
    q: params.get('q') ?? '',
    keywords: unique(params.getAll('keyword')),
    labels: unique(params.getAll('label')),
    owner: params.get('owner') ?? '',
    license: params.get('license') ?? '',
    deprecated: triState(params.get('deprecated')),
    prerelease: triState(params.get('prerelease')),
    updatedSince: params.get('updatedSince') ?? '',
    sort: sort && sortOptions.includes(sort) ? sort : defaultSort,
  }
}

/** Query string of the catalog URL: empty criteria and the default sort are left out. */
export function criteriaToParams(c: SearchCriteria): URLSearchParams {
  const params = new URLSearchParams()
  if (c.q.trim()) params.set('q', c.q.trim())
  c.keywords.forEach((k) => params.append('keyword', k))
  c.labels.forEach((l) => params.append('label', l))
  if (c.owner.trim()) params.set('owner', c.owner.trim())
  if (c.license.trim()) params.set('license', c.license.trim())
  if (c.deprecated) params.set('deprecated', c.deprecated)
  if (c.prerelease) params.set('prerelease', c.prerelease)
  if (c.updatedSince) params.set('updatedSince', c.updatedSince)
  if (c.sort !== defaultSort) params.set('sort', c.sort)
  return params
}

/** Query string sent to the API: the sort is always explicit, the server's default differs. */
export function apiParams(c: SearchCriteria, limit: number, cursor?: string): URLSearchParams {
  const params = criteriaToParams(c)
  params.set('sort', c.sort)
  params.set('limit', String(limit))
  if (cursor) params.set('cursor', cursor)
  return params
}

/** Whether a filter other than the sort is set. */
export function hasCriteria(c: SearchCriteria): boolean {
  const params = criteriaToParams(c)
  params.delete('sort')
  return params.size > 0
}

export const isLabel = (value: string) => /^[^=\s]+=.*$/.test(value)
