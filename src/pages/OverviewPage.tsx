import { LatestPanel } from '@/components/organisms/LatestPanel'
import { ProductAside } from '@/components/organisms/ProductAside'
import { VersionList } from '@/components/organisms/VersionList'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useProduct } from '@/layouts/ProductLayout'

export function OverviewPage() {
  const index = useProduct()
  useDocumentTitle(index.displayName)
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-6">
        <LatestPanel index={index} />
        <VersionList index={index} />
      </div>
      <ProductAside index={index} />
    </div>
  )
}
