import type { Change } from '@/api/types'
import { useI18n } from '@/i18n'
import { EmptyState } from '../molecules/EmptyState'
import { changeKinds, changeLabel } from '@/lib/changes'
import { ChangeTag } from '../molecules/NoteItem'
import { Panel } from '../molecules/Panel'

/** Release notes grouped by type, security first. Descriptions are shown as plain text. */
export function ChangeGroups({ changes }: { changes: Change[] }) {
  const { t } = useI18n()
  const groups = changeKinds.map((kind) => ({ kind, items: changes.filter((c) => c.kind === kind) })).filter((g) => g.items.length > 0)

  return (
    <Panel title={t('product.notes')}>
      {groups.length === 0 ? (
        <EmptyState title={t('notes.empty')} />
      ) : (
        <div className="divide-y divide-line">
          {groups.map(({ kind, items }) => (
            <section
              key={kind}
              aria-label={t(changeLabel(kind))}
              className={`px-4 py-3 ${kind === 'security' ? 'border-l-4 border-l-red-ink bg-red-bg/40' : ''}`}
            >
              <h3 className="mb-2 flex items-center gap-2">
                <ChangeTag kind={kind} />
                <span className="text-xs text-subtle">{items.length}</span>
              </h3>
              <ul className="list-disc space-y-1 pl-5">
                {items.map((c, i) => (
                  <li key={i} className="leading-5">
                    {c.description}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Panel>
  )
}
