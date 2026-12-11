import type { Artifact } from '@/api/types'
import { resolveUrl } from '@/config'
import { useI18n } from '@/i18n'
import { recommend, usePlatform } from '@/lib/platform'
import { AnchorButton } from '../atoms/Button'
import { Chip } from '../atoms/Chip'
import { OsIcon } from '../atoms/OsIcon'

/**
 * The files that match the user's system, above the full list (which stays complete).
 * Nothing is shown when the system is unknown or no file matches it.
 */
export function RecommendedDownloads({ artifacts }: { artifacts: Artifact[] }) {
  const { t, osLabel, formatSize, formatBytes } = useI18n()
  const platform = usePlatform()
  const files = recommend(artifacts, platform)
  if (!platform?.os || files.length === 0) return null

  const system = platform.arch ? `${osLabel(platform.os)} ${platform.arch}` : osLabel(platform.os)
  return (
    <section aria-labelledby="recommended-title" className="border-2 border-ink bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-2.5">
        <h2 id="recommended-title" className="text-[13px] font-semibold">
          {t('release.recommended', { system })}
        </h2>
        {!platform.arch && files.length > 1 && <span className="text-xs text-subtle">{t('release.chooseArch')}</span>}
      </header>
      <ul className="divide-y divide-line">
        {files.map((a) => (
          <li key={a.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <OsIcon os={a.os} size={20} className="shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-[13px] font-medium">{a.name}</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-subtle">
                {a.arch && <Chip mono>{a.arch}</Chip>}
                {a.format && <Chip>{a.format}</Chip>}
                <span title={formatBytes(a.size)}>{formatSize(a.size)}</span>
              </div>
            </div>
            <AnchorButton variant="solid" icon="download" href={resolveUrl(a.url)} download>
              {t('common.download')}
            </AnchorButton>
          </li>
        ))}
      </ul>
    </section>
  )
}
