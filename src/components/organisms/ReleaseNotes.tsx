import { useState } from 'react'
import { registry } from '@/api/client'
import type { ProductIndex, VersionEntry } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/i18n'
import { Accordion } from '../atoms/Accordion'
import { Checkbox } from '../atoms/Checkbox'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'
import { EmptyState } from '../molecules/EmptyState'
import { changeKinds, changeLabel } from '@/lib/changes'
import { NoteItem } from '../molecules/NoteItem'
import { Panel } from '../molecules/Panel'
import { Async } from './Async'
import { ListSkeleton } from './Loading'

function VersionNotes({ product, entry, hidden }: { product: string; entry: VersionEntry; hidden: string[] }) {
  const { t } = useI18n()
  const { state, retry } = useAsync(() => registry.getRelease(product, entry.version), [product, entry.version])
  return (
    <Async
      state={state}
      retry={retry}
      fallback={
        <div className="p-4">
          <ListSkeleton rows={3} />
        </div>
      }
    >
      {(release) => {
        const visible = release.changes.filter((c) => !hidden.includes(c.kind))
        if (release.changes.length === 0) return <EmptyState title={t('notes.empty')} />
        if (visible.length === 0) return <EmptyState title={t('notes.emptyFiltered')} />
        return (
          <ul className="space-y-1 px-4 py-3">
            {visible.map((c, i) => (
              <NoteItem key={i} change={c} />
            ))}
          </ul>
        )
      }}
    </Async>
  )
}

interface ReleaseNotesProps {
  index: ProductIndex
  version: string
}

export function ReleaseNotes({ index, version }: ReleaseNotesProps) {
  const { t, formatDate } = useI18n()
  const [hidden, setHidden] = useState<string[]>([])
  const shown = version === 'all' ? index.versions : index.versions.filter((v) => v.version === version)

  function toggle(kind: string) {
    setHidden((h) => (h.includes(kind) ? h.filter((k) => k !== kind) : [...h, kind]))
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
      <aside>
        <Panel title={t('notes.changeTypes')}>
          <div className="space-y-2.5 p-4">
            {changeKinds.map((k) => (
              <Checkbox key={k} label={t(changeLabel(k))} checked={!hidden.includes(k)} onChange={() => toggle(k)} />
            ))}
          </div>
        </Panel>
      </aside>
      <Panel>
        <ul className="divide-y divide-line">
          {shown.map((v, i) => (
            <li key={v.version}>
              <Accordion
                key={`${version}-${v.version}`}
                defaultOpen={version !== 'all' || i === 0}
                header={
                  <>
                    <span className="font-mono text-[13px] font-medium">{v.version}</span>
                    {v.version === index.latest && <Chip variant="solid">{t('common.latest')}</Chip>}
                    {v.prerelease && <Chip>{t('common.prerelease')}</Chip>}
                    {v.deprecated && <Chip>{t('common.deprecated')}</Chip>}
                    {v.securityUpdates && <Chip icon={<Icon name="shield" size={11} />}>{t('common.security')}</Chip>}
                    <span className="ml-auto text-xs text-subtle">{formatDate(v.publishedAt)}</span>
                  </>
                }
              >
                <VersionNotes product={index.product} entry={v} hidden={hidden} />
              </Accordion>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
