import { useMemo, useState } from 'react'
import { registry } from '@/api/client'
import type { ProductSummary } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/i18n'
import { normalize } from '@/lib/format'
import { Checkbox } from '@/components/atoms/Checkbox'
import { EmptyState } from '@/components/molecules/EmptyState'
import { Panel } from '@/components/molecules/Panel'
import { ProductCard } from '@/components/molecules/ProductCard'
import { SearchInput } from '@/components/molecules/SearchInput'
import { Async } from '@/components/organisms/Async'
import { GridSkeleton } from '@/components/organisms/Loading'

function Catalog({ products }: { products: ProductSummary[] }) {
  const { t, plural, osLabel } = useI18n()
  const [query, setQuery] = useState('')
  const [systems, setSystems] = useState<string[]>([])

  const available = useMemo(
    () => Array.from(new Set(products.flatMap((p) => p.platforms?.map((pl) => pl.os) ?? []))).sort(),
    [products],
  )

  const results = products.filter((p) => {
    const text = normalize(`${p.displayName} ${p.product} ${p.description} ${p.keywords?.join(' ') ?? ''}`)
    const matchesText = text.includes(normalize(query.trim()))
    const matchesOs = systems.length === 0 || p.platforms?.some((pl) => systems.includes(pl.os))
    return matchesText && matchesOs
  })

  function toggle(os: string) {
    setSystems((s) => (s.includes(os) ? s.filter((x) => x !== os) : [...s, os]))
  }

  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <aside>
        <Panel title={t('catalog.platform')}>
          <div className="space-y-2.5 p-4">
            {available.map((os) => (
              <Checkbox
                key={os}
                label={osLabel(os)}
                checked={systems.includes(os)}
                onChange={() => toggle(os)}
                count={products.filter((p) => p.platforms?.some((pl) => pl.os === os)).length}
              />
            ))}
          </div>
        </Panel>
      </aside>
      <section className="space-y-4">
        <div className="flex items-center gap-4">
          <SearchInput
            className="flex-1"
            value={query}
            onChange={setQuery}
            placeholder={t('catalog.searchPlaceholder')}
            aria-label={t('catalog.search')}
          />
          <span className="whitespace-nowrap text-xs text-subtle">
            {plural('catalog.count.one', 'catalog.count.other', results.length)}
          </span>
        </div>
        {results.length === 0 ? (
          <Panel>
            <EmptyState title={t('catalog.empty')} description={t('catalog.emptyHint')} />
          </Panel>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((p) => (
              <ProductCard key={p.product} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export function CatalogPage() {
  const { t } = useI18n()
  const { state, retry } = useAsync(() => registry.listProducts(), [])
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-5 text-xl font-semibold">{t('catalog.title')}</h1>
      <Async state={state} retry={retry} fallback={<GridSkeleton />}>
        {(products) => <Catalog products={products} />}
      </Async>
    </div>
  )
}
