import { Link } from 'react-router-dom'
import type { ProductIndex } from '@/api/types'
import { Icon } from '../atoms/Icon'
import { ProductLogo } from '../atoms/ProductLogo'
import { Chip } from '../atoms/Chip'
import { LinkButton } from '../atoms/Button'
import { useI18n } from '@/i18n'
import { TabNav } from '../molecules/TabNav'

export function ProductHeader({ index }: { index: ProductIndex }) {
  const { t } = useI18n()
  const base = `/products/${encodeURIComponent(index.product)}`
  const latest = index.versions.find((v) => v.version === index.latest)
  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <Icon name="arrowLeft" size={14} />
          {t('nav.home')}
        </Link>
        <div className="flex items-start gap-4">
          <ProductLogo name={index.displayName} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold">{index.displayName}</h1>
              {index.latest ? (
                <Chip variant="solid" mono>
                  {index.latest}
                </Chip>
              ) : (
                <span className="text-xs text-subtle">{t('product.noLatestShort')}</span>
              )}
              {latest?.prerelease && <Chip>{t('common.prerelease')}</Chip>}
              {latest?.deprecated && <Chip>{t('common.deprecated')}</Chip>}
            </div>
            {index.description && <p className="mt-1 max-w-2xl text-muted">{index.description}</p>}
            <p className="mt-1 font-mono text-xs text-subtle">{index.product}</p>
          </div>
          {index.latest && (
            <LinkButton to={`${base}/artifacts`} variant="solid" icon="download" className="hidden sm:inline-flex">
              {t('common.download')}
            </LinkButton>
          )}
        </div>
        <div className="mt-5">
          <TabNav
            label={t('product.sections')}
            tabs={[
              { to: base, label: t('product.overview'), end: true },
              { to: `${base}/notes`, label: t('product.notes') },
              { to: `${base}/artifacts`, label: t('product.artifacts') },
              { to: `${base}/install`, label: t('product.install') },
            ]}
          />
        </div>
      </div>
    </div>
  )
}
