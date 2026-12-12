import type { ChangeKind } from '@/api/types'
import type { MessageKey } from '@/i18n'

/** Order of the release notes: security first. */
export const changeKinds: ChangeKind[] = ['security', 'added', 'changed', 'fixed', 'deprecated', 'removed']

export const changeLabel = (kind: ChangeKind): MessageKey => `change.${kind}`
