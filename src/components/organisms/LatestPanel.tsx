import type { ProductIndex } from '@/api/types'
import { useI18n } from '@/i18n'
import { LinkButton } from '../atoms/Button'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'
import { EmptyState } from '../molecules/EmptyState'
import { Panel } from '../molecules/Panel'
import { versionPath } from './ReleaseHeader'
import { ReleaseWarnings } from './ReleaseWarnings'

/** The latest version, as the publisher designated it (rule 2): never deduced from the numbers. */
export function LatestPanel({ index }: { index: ProductIndex }) {
  const { t, formatDate } = useI18n()
  const entry = index.latest ? index.versions.find((v) => v.version === index.latest) : undefined

  if (!index.latest) {
    return (
      <Panel title={t('product.latestTitle')}>
        <EmptyState icon="info" title={t('product.noLatest')} description={t('product.noLatestPick')} />
      </Panel>
    )
  }

  return (
    <Panel title={t('product.latestTitle')}>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-lg font-semibold">{index.latest}</span>
          {entry?.prerelease && <Chip>{t('common.prerelease')}</Chip>}
          {entry?.deprecated && <Chip>{t('common.deprecated')}</Chip>}
          {entry?.securityUpdates && <Chip icon={<Icon name="shield" size={11} />}>{t('common.security')}</Chip>}
          {entry && <span className="text-xs text-subtle">{t('product.publishedOn', { date: formatDate(entry.publishedAt) })}</span>}
          <LinkButton to={versionPath(index.product, index.latest)} size="sm" variant="solid" className="ml-auto">
            {t('product.seeVersion')}
          </LinkButton>
        </div>
        {entry && <ReleaseWarnings release={entry} index={index} security={false} />}
      </div>
    </Panel>
  )
}
