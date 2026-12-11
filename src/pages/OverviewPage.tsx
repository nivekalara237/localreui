import { Panel } from '@/components/molecules/Panel'
import { EmptyState } from '@/components/molecules/EmptyState'
import { MarkdownViewer } from '@/components/molecules/MarkdownViewer'
import { ProductAside } from '@/components/organisms/ProductAside'
import { VersionList } from '@/components/organisms/VersionList'
import { useI18n } from '@/i18n'
import { useProduct } from '@/layouts/ProductLayout'

export function OverviewPage() {
  const { t } = useI18n()
  const index = useProduct()
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-6">
        <Panel>
          {index.readme ? (
            <div className="p-6">
              <MarkdownViewer source={index.readme} />
            </div>
          ) : (
            <EmptyState icon="file" title={t('product.noDocs')} description={t('product.noDocsHint')} />
          )}
        </Panel>
        <VersionList index={index} limit={8} />
      </div>
      <ProductAside index={index} />
    </div>
  )
}
