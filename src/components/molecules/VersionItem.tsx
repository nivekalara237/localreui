import { NavLink } from 'react-router-dom'
import type { VersionEntry } from '@/api/types'
import { useI18n } from '@/i18n'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'

interface VersionItemProps {
  entry: VersionEntry
  latest: boolean
  to: string
}

export function VersionItem({ entry, latest, to }: VersionItemProps) {
  const { t, formatDate } = useI18n()
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2 ${isActive ? 'bg-surface-2' : ''}`
      }
    >
      <span className="font-mono text-[13px] font-medium">{entry.version}</span>
      <span className="flex flex-1 flex-wrap items-center gap-1.5">
        {latest && <Chip variant="solid">{t('common.latest')}</Chip>}
        {entry.prerelease && <Chip>{t('common.prerelease')}</Chip>}
        {entry.deprecated && <Chip>{t('common.deprecated')}</Chip>}
        {entry.securityUpdates && (
          <Chip icon={<Icon name="shield" size={11} />}>{t('common.security')}</Chip>
        )}
      </span>
      <span className="text-xs text-subtle">{formatDate(entry.publishedAt)}</span>
    </NavLink>
  )
}
