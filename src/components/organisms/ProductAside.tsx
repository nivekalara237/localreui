import type { ProductIndex } from '@/api/types'
import { useI18n } from '@/i18n'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'
import { CodeBlock } from '../molecules/CodeBlock'
import { DownloadsPanel } from './DownloadsPanel'
import { Panel } from '../molecules/Panel'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[90px_1fr] gap-2 px-4 py-2">
      <dt className="text-subtle">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

export function ProductAside({ index }: { index: ProductIndex }) {
  const { t, formatDate } = useI18n()
  return (
    <div className="space-y-4">
      <DownloadsPanel index={index} />
      {index.install && (
        <Panel title={t('product.install')}>
          <div className="p-3">
            <CodeBlock code={index.install.replace(/```\w*\n?/g, '').trim()} />
          </div>
        </Panel>
      )}
      <Panel title={t('product.details')}>
        <dl className="divide-y divide-line">
          <Row label={t('product.license')}>{index.license}</Row>
          <Row label={t('product.updated')}>{formatDate(index.updatedAt)}</Row>
          <Row label={t('product.owners')}>
            {index.owners.map((o) => (
              <div key={o.name}>{o.name}</div>
            ))}
          </Row>
          {index.keywords.length > 0 && (
            <Row label={t('product.keywords')}>
              <span className="flex flex-wrap gap-1.5">
                {index.keywords.map((k) => (
                  <Chip key={k}>{k}</Chip>
                ))}
              </span>
            </Row>
          )}
        </dl>
      </Panel>
      {index.links.length > 0 && (
        <Panel title={t('product.links')}>
          <ul className="divide-y divide-line">
            {index.links.map((l) => (
              <li key={l.url}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between px-4 py-2 hover:bg-surface-2"
                >
                  {l.name}
                  <Icon name="external" size={14} className="text-subtle" />
                </a>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
