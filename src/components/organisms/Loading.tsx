import { useI18n } from '@/i18n'
import { Skeleton } from '../atoms/Skeleton'

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  const { t } = useI18n()
  return (
    <div className="space-y-2" aria-busy="true" aria-label={t('common.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14" />
      ))}
    </div>
  )
}

export function GridSkeleton() {
  const { t } = useI18n()
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label={t('common.loading')}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-36" />
      ))}
    </div>
  )
}
