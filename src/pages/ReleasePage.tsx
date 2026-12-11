import { useSearchParams } from 'react-router-dom'
import { registry } from '@/api/client'
import type { Release } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { Select } from '@/components/atoms/Select'
import { LinkButton } from '@/components/atoms/Button'
import { EmptyState } from '@/components/molecules/EmptyState'
import { versionPath } from '@/components/organisms/ReleaseHeader'
import { ReleaseWarnings } from '@/components/organisms/ReleaseWarnings'
import { Panel } from '@/components/molecules/Panel'
import { Async } from '@/components/organisms/Async'
import { ArtifactTable } from '@/components/organisms/ArtifactTable'
import { ListSkeleton } from '@/components/organisms/Loading'
import { ReleaseNotes } from '@/components/organisms/ReleaseNotes'
import { useI18n } from '@/i18n'
import { useProduct } from '@/layouts/ProductLayout'

interface ReleasePageProps {
  render: (release: Release) => React.ReactNode
}

function LoadedRelease({ product, version, render }: ReleasePageProps & { product: string; version: string }) {
  const { t } = useI18n()
  const { state, retry } = useAsync(() => registry.getRelease(product, version), [product, version])
  return (
    <Async state={state} retry={retry} notFound={t('error.notFound.version', { version })} fallback={<ListSkeleton />}>
      {render}
    </Async>
  )
}

function ReleasePage({ render }: ReleasePageProps) {
  const { t } = useI18n()
  const index = useProduct()
  useDocumentTitle(`${index.displayName} · ${t('product.artifacts')}`)
  const [params, setParams] = useSearchParams()
  // The latest version is the publisher's choice: with none, the user picks a version.
  const version = params.get('v') ?? index.latest ?? ''
  const selected = index.versions.find((v) => v.version === version)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label htmlFor="version" className="text-sm text-muted">
          {t('common.version')}
        </label>
        <Select
          id="version"
          value={version}
          onChange={(e) => setParams({ v: e.target.value })}
          options={[
            ...(version ? [] : [{ value: '', label: t('product.chooseVersion') }]),
            ...index.versions.map((v) => ({ value: v.version, label: v.version })),
          ]}
          className="font-mono"
        />
        {version && (
          <LinkButton to={versionPath(index.product, version)} size="sm" variant="ghost">
            {t('release.details')}
          </LinkButton>
        )}
      </div>
      {selected && <ReleaseWarnings release={selected} index={index} security={false} />}
      {version ? (
        <LoadedRelease product={index.product} version={version} render={render} />
      ) : (
        <Panel>
          <EmptyState title={t('product.noLatest')} description={t('product.noLatestHint')} />
        </Panel>
      )}
    </div>
  )
}

export function NotesPage() {
  const { t } = useI18n()
  const index = useProduct()
  useDocumentTitle(`${index.displayName} · ${t('product.notes')}`)
  const [params, setParams] = useSearchParams()
  const version = params.get('v') ?? 'all'

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label htmlFor="version" className="text-sm text-muted">
          {t('common.version')}
        </label>
        <Select
          id="version"
          value={version}
          onChange={(e) => setParams(e.target.value === 'all' ? {} : { v: e.target.value })}
          options={[
            { value: 'all', label: t('common.allVersions') },
            ...index.versions.map((v) => ({ value: v.version, label: v.version })),
          ]}
          className="font-mono"
        />
      </div>
      <ReleaseNotes index={index} version={version} />
    </div>
  )
}

export function ArtifactsPage() {
  return <ReleasePage render={(release) => <ArtifactTable release={release} />} />
}
