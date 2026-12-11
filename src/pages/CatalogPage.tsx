import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BadRequestError } from '@/api/errors'
import {
  criteriaFromParams,
  criteriaToParams,
  emptyCriteria,
  hasCriteria,
  sortOptions,
  type SearchCriteria,
  type SortOption,
} from '@/api/search'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useProductSearch } from '@/hooks/useProductSearch'
import { useI18n } from '@/i18n'
import type { MessageKey } from '@/i18n/messages/en'
import { Button } from '@/components/atoms/Button'
import { Select } from '@/components/atoms/Select'
import { EmptyState } from '@/components/molecules/EmptyState'
import { Panel } from '@/components/molecules/Panel'
import { ProductCard } from '@/components/molecules/ProductCard'
import { SearchInput } from '@/components/molecules/SearchInput'
import { CatalogFilters } from '@/components/organisms/CatalogFilters'
import { ErrorState } from '@/components/organisms/ErrorState'
import { GridSkeleton } from '@/components/organisms/Loading'

/** Free text, applied after a short pause so each key does not start a request. */
function QueryInput({ value, onCommit }: { value: string; onCommit: (q: string) => void }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  useEffect(() => {
    if (draft.trim() === value) return
    const timer = setTimeout(() => onCommit(draft.trim()), 300)
    return () => clearTimeout(timer)
  }, [draft, value, onCommit])

  return (
    <SearchInput
      className="min-w-0 flex-1"
      value={draft}
      onChange={setDraft}
      placeholder={t('catalog.searchPlaceholder')}
      aria-label={t('catalog.search')}
    />
  )
}

export function CatalogPage() {
  const { t, plural } = useI18n()
  const [params, setParams] = useSearchParams()
  const criteria = useMemo(() => criteriaFromParams(params), [params])
  const filtered = hasCriteria(criteria)
  const { state, loadMore, retry } = useProductSearch(criteria)
  useDocumentTitle(t('catalog.title'))
  const [showFilters, setShowFilters] = useState(false)
  const activeFilters = [...criteriaToParams(criteria).keys()].filter((k) => k !== 'q' && k !== 'sort').length

  const update = useMemo(
    () => (patch: Partial<SearchCriteria>) =>
      setParams((current) => criteriaToParams({ ...criteriaFromParams(current), ...patch }), { replace: 'q' in patch }),
    [setParams],
  )
  const commitQuery = useMemo(() => (q: string) => update({ q }), [update])
  const reset = () => setParams(criteriaToParams({ ...emptyCriteria, sort: criteria.sort }))

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-5 text-xl font-semibold">{t('catalog.title')}</h1>
      <div className="grid gap-6 md:grid-cols-[240px_1fr]">
        <aside id="catalog-filters" className={`${showFilters ? '' : 'hidden'} md:block`}>
          <CatalogFilters criteria={criteria} onChange={update} onReset={filtered ? reset : undefined} />
        </aside>
        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <QueryInput value={criteria.q} onCommit={commitQuery} />
            <Button
              className="md:hidden"
              aria-expanded={showFilters}
              aria-controls="catalog-filters"
              onClick={() => setShowFilters((v) => !v)}
            >
              {activeFilters ? t('catalog.filtersCount', { count: activeFilters }) : t('catalog.filters')}
            </Button>
            <label className="flex w-full items-center gap-2 text-sm text-muted sm:w-auto">
              {t('catalog.sort')}
              <Select
                className="min-w-0 flex-1 sm:flex-none"
                value={criteria.sort}
                onChange={(e) => update({ sort: e.target.value as SortOption })}
                options={sortOptions.map((s) => ({ value: s, label: t(`catalog.sort.${s}` as MessageKey) }))}
              />
            </label>
          </div>

          {state.status === 'loading' && <GridSkeleton />}

          {state.status === 'error' &&
            (state.error instanceof BadRequestError ? (
              <Panel>
                <EmptyState
                  title={t('catalog.invalid')}
                  description={`${t('catalog.invalidHint')} ${state.error.message}`}
                  action={<Button onClick={reset}>{t('catalog.reset')}</Button>}
                />
              </Panel>
            ) : (
              <ErrorState error={state.error} onRetry={retry} />
            ))}

          {state.status === 'ready' && (
            <>
              <p className="text-xs text-subtle" aria-live="polite">
                {state.items.length < state.total
                  ? t('catalog.shown', { shown: state.items.length, total: state.total })
                  : plural('catalog.count.one', 'catalog.count.other', state.total)}
              </p>
              {state.total === 0 ? (
                <Panel>
                  {filtered ? (
                    <EmptyState
                      title={t('catalog.empty')}
                      description={t('catalog.emptyHint')}
                      action={<Button onClick={reset}>{t('catalog.reset')}</Button>}
                    />
                  ) : (
                    <EmptyState title={t('catalog.emptyRegistry')} description={t('catalog.emptyRegistryHint')} />
                  )}
                </Panel>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {state.items.map((p) => (
                    <ProductCard key={p.product} product={p} />
                  ))}
                </div>
              )}
              {state.next && (
                <div className="flex flex-col items-center gap-2 pt-2">
                  {state.more === 'error' && <p className="text-sm text-muted">{t('catalog.loadMoreError')}</p>}
                  <Button onClick={loadMore} disabled={state.more === 'loading'} icon={state.more === 'error' ? 'refresh' : undefined}>
                    {state.more === 'loading' ? t('common.loading') : t('catalog.loadMore')}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
