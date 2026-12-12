import { Link, Navigate, useParams } from 'react-router-dom'
import { registry } from '@/api/client'
import type { ProductIndex } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useI18n } from '@/i18n'
import { useProduct } from '@/layouts/useProduct'
import { Icon } from '@/components/atoms/Icon'
import { EmptyState } from '@/components/molecules/EmptyState'
import { Panel } from '@/components/molecules/Panel'
import { ArtifactTable } from '@/components/organisms/ArtifactTable'
import { Async } from '@/components/organisms/Async'
import { ChangeGroups } from '@/components/organisms/ChangeGroups'
import { ListSkeleton } from '@/components/organisms/Loading'
import { RecommendedDownloads } from '@/components/organisms/RecommendedDownloads'
import { ReleaseHeader } from '@/components/organisms/ReleaseHeader'
import { versionPath } from '@/lib/paths'
import { ReleaseWarnings } from '@/components/organisms/ReleaseWarnings'

function VersionDetail({ index, version }: { index: ProductIndex; version: string }) {
  const { t } = useI18n()
  const { state, retry } = useAsync(() => registry.getRelease(index.product, version), [index.product, version])
  return (
    <Async state={state} retry={retry} notFound={t('error.notFound.version', { version })} fallback={<ListSkeleton rows={4} />}>
      {(release) => (
        <div className="space-y-4">
          <ReleaseHeader release={release} index={index} />
          <ReleaseWarnings release={release} index={index} />
          <RecommendedDownloads artifacts={release.artifacts} />
          <ChangeGroups changes={release.changes} />
          <ArtifactTable release={release} />
        </div>
      )}
    </Async>
  )
}

/** `/products/:slug/versions/:version`. `latest` is resolved from the index, never sent as is. */
export function VersionPage() {
  const { t } = useI18n()
  const index = useProduct()
  const { version = '' } = useParams()
  useDocumentTitle(`${index.displayName} ${version}`)

  if (version === 'latest') {
    if (index.latest) return <Navigate to={versionPath(index.product, index.latest)} replace />
    return (
      <Panel>
        <EmptyState title={t('product.noLatest')} />
      </Panel>
    )
  }

  return (
    <div className="space-y-4">
      <Link
        to={`/products/${encodeURIComponent(index.product)}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <Icon name="arrowLeft" size={14} />
        {t('release.back')}
      </Link>
      <VersionDetail key={version} index={index} version={version} />
    </div>
  )
}
