import type { Change, ChangeKind } from '@/api/types'
import { useI18n, type MessageKey } from '@/i18n'

export const changeKinds: ChangeKind[] = ['security', 'added', 'changed', 'fixed', 'deprecated', 'removed']

export const changeLabel = (kind: ChangeKind): MessageKey => `change.${kind}`

const tones: Record<ChangeKind, string> = {
  security: 'bg-red-bg text-red-ink',
  added: 'bg-green-bg text-green-ink',
  changed: 'bg-blue-bg text-blue-ink',
  fixed: 'bg-blue-bg text-blue-ink',
  deprecated: 'bg-gray-bg text-gray-ink',
  removed: 'bg-gray-bg text-gray-ink',
}

export function ChangeTag({ kind }: { kind: ChangeKind }) {
  const { t } = useI18n()
  return (
    <span className={`inline-flex h-5 items-center px-1.5 text-[11px] font-medium leading-none ${tones[kind]}`}>
      {t(changeLabel(kind))}
    </span>
  )
}

export function NoteItem({ change }: { change: Change }) {
  return (
    <li className="flex items-start gap-3 py-1">
      <span className="w-28 shrink-0">
        <ChangeTag kind={change.kind} />
      </span>
      <span className="leading-5">{change.description}</span>
    </li>
  )
}
