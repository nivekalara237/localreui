import { registry } from '@/api/client'
import type { Artifact, ProductIndex } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/i18n'
import { AnchorButton, LinkButton } from '../atoms/Button'
import { Chip } from '../atoms/Chip'
import { OsIcon } from '../atoms/OsIcon'
import { Skeleton } from '../atoms/Skeleton'
import { Panel } from '../molecules/Panel'

const primary = (a: Artifact) => a.kind === 'archive' || a.kind === 'binary' || a.kind === 'file'

function pick(artifacts: Artifact[]): Artifact[] {
  const seen = new Set<string>()
  return artifacts.filter(primary).filter((a) => {
    const key = `${a.os}/${a.arch}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function DownloadsPanel({ index }: { index: ProductIndex }) {
  const { t, formatSize, osLabel } = useI18n()
  const { state } = useAsync(
    () => (index.latest ? registry.getRelease(index.product, index.latest) : Promise.resolve(null)),
    [index.product, index.latest],
  )
  const all = `/products/${index.product}/artifacts`

  return (
    <Panel
      title={t('downloads.title')}
      action={index.latest && <span className="font-mono text-xs text-subtle">{index.latest}</span>}
    >
      {state.status === 'loading' && (
        <div className="space-y-2 p-4">
          <Skeleton className="h-8" />
          <Skeleton className="h-8" />
        </div>
      )}
      {state.status === 'error' && <p className="px-4 py-3 text-muted">{t('downloads.unavailable')}</p>}
      {state.status === 'ready' && (
        <>
          <ul className="divide-y divide-line">
            {pick(state.data?.artifacts ?? []).map((a) => (
              <li key={a.name} className="flex items-center gap-3 px-4 py-2.5">
                <OsIcon os={a.os} size={18} className="shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="truncate">
                    {osLabel(a.os)}
                    {a.arch && <span className="ml-1.5 font-mono text-xs text-subtle">{a.arch}</span>}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-subtle">
                    {a.format && <Chip>{a.format}</Chip>}
                    {formatSize(a.size)}
                  </div>
                </div>
                <AnchorButton size="sm" iconOnly icon="download" href={a.url} download aria-label={t('downloads.file', { name: a.name })} />
              </li>
            ))}
          </ul>
          <div className="border-t border-line p-3">
            <LinkButton to={all} size="sm" variant="ghost" className="w-full">
              {t('downloads.all')}
            </LinkButton>
          </div>
        </>
      )}
    </Panel>
  )
}
