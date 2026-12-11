import type { ProductIndex } from '@/api/types'
import { ProductLogo } from '../atoms/ProductLogo'
import { Chip } from '../atoms/Chip'
import { LinkButton } from '../atoms/Button'
import { useI18n } from '@/i18n'
import { TabNav } from '../molecules/TabNav'

export function ProductHeader({ index }: { index: ProductIndex }) {
  const { t } = useI18n()
  const base = `/products/${index.product}`
  const deprecated = index.versions.find((v) => v.version === index.latest)?.deprecated
  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <div className="flex items-start gap-4">
          <ProductLogo name={index.displayName} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold">{index.displayName}</h1>
              {index.latest && <Chip variant="solid" mono>{index.latest}</Chip>}
              {deprecated && <Chip>{t('common.deprecated')}</Chip>}
            </div>
            <p className="mt-1 max-w-2xl text-muted">{index.description}</p>
          </div>
          <LinkButton to={`${base}/artifacts`} variant="solid" icon="download" className="hidden sm:inline-flex">
            {t('common.download')}
          </LinkButton>
        </div>
        <div className="mt-5">
          <TabNav
            label={t('product.sections')}
            tabs={[
              { to: base, label: t('product.overview'), end: true },
              { to: `${base}/notes`, label: t('product.notes') },
              { to: `${base}/artifacts`, label: t('product.artifacts') },
            ]}
          />
        </div>
      </div>
    </div>
  )
}
