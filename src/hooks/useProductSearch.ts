import { useCallback, useEffect, useRef, useState } from 'react'
import { registry } from '@/api/client'
import { apiParams, criteriaToParams, type SearchCriteria } from '@/api/search'
import type { SearchItem } from '@/api/types'

export const PAGE_SIZE = 24

export type SearchState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | {
      status: 'ready'
      items: SearchItem[]
      total: number
      next: string | null
      /** State of the "load more" request. */
      more: 'idle' | 'loading' | 'error'
    }

/**
 * Pages of `GET /products/search` for the given criteria.
 * Changing the criteria starts over from the first page; `loadMore` appends the next one.
 */
export function useProductSearch(criteria: SearchCriteria) {
  const key = criteriaToParams(criteria).toString() + `&sort=${criteria.sort}`
  const [state, setState] = useState<SearchState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  // Guards against a late answer for criteria that are no longer shown.
  const current = useRef(key)

  useEffect(() => {
    current.current = key
    setState({ status: 'loading' })
    registry.searchProducts(apiParams(criteria, PAGE_SIZE)).then(
      (page) =>
        current.current === key && setState({ status: 'ready', items: page.items, total: page.total, next: page.next, more: 'idle' }),
      (error) => current.current === key && setState({ status: 'error', error }),
    )
    // `key` covers every field of `criteria`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const loadMore = useCallback(() => {
    if (state.status !== 'ready' || !state.next || state.more === 'loading') return
    const cursor = state.next
    setState({ ...state, more: 'loading' })
    registry.searchProducts(apiParams(criteria, PAGE_SIZE, cursor)).then(
      (page) =>
        current.current === key &&
        setState((s) =>
          s.status === 'ready' ? { ...s, items: [...s.items, ...page.items], total: page.total, next: page.next, more: 'idle' } : s,
        ),
      () => current.current === key && setState((s) => (s.status === 'ready' ? { ...s, more: 'error' } : s)),
    )
  }, [state, criteria, key])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { state, loadMore, retry }
}
