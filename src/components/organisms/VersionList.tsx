import type { ProductIndex } from '@/api/types'
import { useI18n } from '@/i18n'
import { List } from '../atoms/List'
import { Panel } from '../molecules/Panel'
import { VersionItem } from '../molecules/VersionItem'

export function VersionList({ index, limit }: { index: ProductIndex; limit?: number }) {
  const { t } = useI18n()
  const versions = limit ? index.versions.slice(0, limit) : index.versions
  return (
    <Panel title={t('product.versions')}>
      <List divided>
        {versions.map((v) => (
          <li key={v.version}>
            <VersionItem
              entry={v}
              latest={v.version === index.latest}
              to={`/products/${index.product}/notes?v=${encodeURIComponent(v.version)}`}
            />
          </li>
        ))}
      </List>
    </Panel>
  )
}
