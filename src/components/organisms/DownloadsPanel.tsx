import { registry } from '@/api/client'
import type { Artifact, ProductIndex } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { recommend, usePlatform } from '@/lib/platform'
import { useI18n } from '@/i18n'
import { LinkButton } from '../atoms/Button'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'
import { OsIcon } from '../atoms/OsIcon'
import { Skeleton } from '../atoms/Skeleton'
import { DownloadButton } from '../molecules/Download'
import { Panel } from '../molecules/Panel'

const primary = (a: Artifact) => a.kind === 'archive' || a.kind === 'binary' || a.kind === 'file'

/** One file per system and arch; the user's system first (spec §4.4), the others kept. */
function pick(artifacts: Artifact[], first: Artifact[]): Artifact[] {
  const seen = new Set<string>()
  return [...first, ...artifacts.filter(primary)].filter((a) => {
    const key = `${a.os}/${a.arch}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function DownloadsPanel({ index }: { index: ProductIndex }) {
  const { t, formatSize, formatBytes, osLabel } = useI18n()
  const platform = usePlatform()
  const { state } = useAsync(
    () => (index.latest ? registry.getRelease(index.product, index.latest) : Promise.resolve(null)),
    [index.product, index.latest],
  )
  const all = `/products/${encodeURIComponent(index.product)}/artifacts`
  const entry = index.versions.find((v) => v.version === index.latest)
  const warning = entry?.deprecated ? t('downloads.deprecated') : entry?.prerelease ? t('downloads.prerelease') : null

  return (
    <Panel title={t('downloads.title')} action={index.latest && <span className="font-mono text-xs text-subtle">{index.latest}</span>}>
      {state.status === 'loading' && (
        <div className="space-y-2 p-4">
          <Skeleton className="h-8" />
          <Skeleton className="h-8" />
        </div>
      )}
      {state.status === 'error' && <p className="px-4 py-3 text-muted">{t('downloads.unavailable')}</p>}
      {state.status === 'ready' && !state.data && <p className="px-4 py-3 text-muted">{t('product.noLatest')}</p>}
      {state.status === 'ready' && state.data && (
        <>
          {warning && (
            <p role="note" className="flex gap-2 border-b border-line bg-gray-bg px-4 py-2 text-xs text-gray-ink">
              <Icon name="info" size={14} className="mt-px shrink-0" />
              {warning}
            </p>
          )}
          <ul className="divide-y divide-line">
            {pick(state.data.artifacts, recommend(state.data.artifacts, platform)).map((a) => (
              <li key={a.name} className="flex items-center gap-3 px-4 py-2.5">
                <OsIcon os={a.os} size={18} className="shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="truncate">
                    {osLabel(a.os)}
                    {a.arch && <span className="ml-1.5 font-mono text-xs text-subtle">{a.arch}</span>}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-subtle">
                    {a.format && <Chip>{a.format}</Chip>}
                    <span title={formatBytes(a.size)}>{formatSize(a.size)}</span>
                  </div>
                </div>
                <DownloadButton
                  size="sm"
                  iconOnly
                  icon="download"
                  url={a.url}
                  bytes={a.size}
                  os={a.os}
                  aria-label={t('downloads.file', { name: a.name })}
                />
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
