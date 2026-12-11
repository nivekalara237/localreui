import { useSearchParams } from 'react-router-dom'
import { registry } from '@/api/client'
import type { Release } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { Select } from '@/components/atoms/Select'
import { Async } from '@/components/organisms/Async'
import { ArtifactTable } from '@/components/organisms/ArtifactTable'
import { ListSkeleton } from '@/components/organisms/Loading'
import { ReleaseNotes } from '@/components/organisms/ReleaseNotes'
import { useI18n } from '@/i18n'
import { useProduct } from '@/layouts/ProductLayout'

interface ReleasePageProps {
  render: (release: Release) => React.ReactNode
}

function ReleasePage({ render }: ReleasePageProps) {
  const { t } = useI18n()
  const index = useProduct()
  const [params, setParams] = useSearchParams()
  const version = params.get('v') ?? index.latest ?? ''
  const { state, retry } = useAsync(() => registry.getRelease(index.product, version), [index.product, version])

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
          options={index.versions.map((v) => ({ value: v.version, label: v.version }))}
          className="font-mono"
        />
      </div>
      <Async state={state} retry={retry} resource={t('product.versionResource', { version })} fallback={<ListSkeleton />}>
        {render}
      </Async>
    </div>
  )
}

export function NotesPage() {
  const { t } = useI18n()
  const index = useProduct()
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
