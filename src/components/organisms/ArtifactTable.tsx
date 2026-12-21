import { useState } from 'react'
import type { Release } from '@/api/types'
import { absoluteUrl } from '@/config'
import { useI18n } from '@/i18n'
import { OsIcon } from '../atoms/OsIcon'
import { ArtifactItem } from '../molecules/ArtifactItem'
import { CopyButton } from '../molecules/CopyButton'
import { DownloadButton, DownloadText } from '../molecules/Download'
import { EmptyState } from '../molecules/EmptyState'
import { Panel } from '../molecules/Panel'

export function ArtifactTable({ release }: { release: Release }) {
  const { t, osLabel } = useI18n()
  const systems = Array.from(new Set(release.artifacts.map((a) => a.os ?? 'none')))
  const [os, setOs] = useState<string>('all')
  const items = release.artifacts.filter((a) => os === 'all' || (a.os ?? 'none') === os)

  return (
    <div className="space-y-4">
      {systems.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('artifacts.system')}>
          {['all', ...systems].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={os === s}
              onClick={() => setOs(s)}
              className={`inline-flex h-8 items-center gap-2 border px-3 text-[13px] font-medium ${
                os === s ? 'border-ink bg-ink text-canvas' : 'border-line-strong hover:border-ink'
              }`}
            >
              {s !== 'all' && <OsIcon os={s === 'none' ? null : s} size={14} />}
              {s === 'all' ? t('artifacts.all') : osLabel(s === 'none' ? null : s)}
            </button>
          ))}
        </div>
      )}
      <Panel title={t('artifacts.title', { version: release.version })}>
        {items.length === 0 ? (
          <EmptyState title={t('artifacts.empty')} description={t('artifacts.emptyHint')} />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((a) => (
              <ArtifactItem key={a.name} product={release.product} artifact={a} />
            ))}
          </ul>
        )}
      </Panel>
      {release.checksums && (
        <Panel title={t('artifacts.checksums')}>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="truncate font-mono text-[13px]">{release.checksums.name}</span>
            <span className="flex flex-wrap items-center gap-2">
              {release.checksums.signature && (
                <DownloadText url={release.checksums.signature} className="text-xs text-subtle underline underline-offset-2 hover:text-ink">
                  {t('artifacts.signature')}
                </DownloadText>
              )}
              {release.checksums.certificate && (
                <DownloadText
                  url={release.checksums.certificate}
                  className="text-xs text-subtle underline underline-offset-2 hover:text-ink"
                >
                  {t('artifacts.certificate')}
                </DownloadText>
              )}
              <CopyButton text={absoluteUrl(release.checksums.url)} label={t('artifacts.copyUrl')} />
              <DownloadButton size="sm" icon="download" url={release.checksums.url}>
                {t('common.download')}
              </DownloadButton>
            </span>
          </div>
        </Panel>
      )}
    </div>
  )
}
