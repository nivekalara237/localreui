import { Link } from 'react-router-dom'
import type { ProductSummary, SearchItem } from '@/api/types'
import { useI18n } from '@/i18n'
import { Chip } from '../atoms/Chip'
import { ProductLogo } from '../atoms/ProductLogo'

const MAX_KEYWORDS = 3

export function ProductCard({ product: p }: { product: ProductSummary | SearchItem }) {
  const { t, formatDate } = useI18n()
  const item = 'keywords' in p ? p : undefined
  return (
    <Link
      to={`/products/${encodeURIComponent(p.product)}`}
      className="flex h-full flex-col gap-3 border border-line bg-surface p-4 transition-colors hover:border-ink"
    >
      <div className="flex items-start gap-3">
        <ProductLogo name={p.displayName} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{p.displayName}</div>
          <div className="truncate font-mono text-xs text-subtle">
            {p.latest ?? t('product.noLatestShort')}
          </div>
        </div>
        {item?.deprecated && <Chip>{t('common.deprecated')}</Chip>}
      </div>
      <p className="line-clamp-2 flex-1 text-muted">{p.description}</p>
      {item && item.keywords.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {item.keywords.slice(0, MAX_KEYWORDS).map((k) => (
            <Chip key={k}>{k}</Chip>
          ))}
          {item.keywords.length > MAX_KEYWORDS && (
            <span className="text-xs text-subtle">+{item.keywords.length - MAX_KEYWORDS}</span>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 text-xs text-subtle">
        <span className="truncate font-mono">{p.product}</span>
        <span className="shrink-0">{formatDate(p.updatedAt)}</span>
      </div>
    </Link>
  )
}
