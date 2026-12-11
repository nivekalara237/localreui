import { Link } from 'react-router-dom'
import type { ProductSummary } from '@/api/types'
import { useI18n } from '@/i18n'
import { Chip } from '../atoms/Chip'
import { OsIcon } from '../atoms/OsIcon'
import { ProductLogo } from '../atoms/ProductLogo'

export function ProductCard({ product: p }: { product: ProductSummary }) {
  const { t, formatDate, osLabel } = useI18n()
  return (
    <Link
      to={`/products/${p.product}`}
      className="flex h-full flex-col gap-3 border border-line bg-surface p-4 transition-colors hover:border-ink"
    >
      <div className="flex items-start gap-3">
        <ProductLogo name={p.displayName} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{p.displayName}</div>
          <div className="font-mono text-xs text-subtle">{p.latest ?? '—'}</div>
        </div>
        {p.deprecated && <Chip>{t('common.deprecated')}</Chip>}
      </div>
      <p className="line-clamp-2 flex-1 text-muted">{p.description}</p>
      <div className="flex items-center justify-between text-xs text-subtle">
        <span className="flex items-center gap-2">
          {p.platforms?.map((pl) => (
            <span key={pl.os} title={osLabel(pl.os)}>
              <OsIcon os={pl.os} size={14} />
            </span>
          ))}
        </span>
        <span>{formatDate(p.updatedAt)}</span>
      </div>
    </Link>
  )
}
