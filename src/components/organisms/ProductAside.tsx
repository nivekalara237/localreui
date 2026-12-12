import { Link } from 'react-router-dom'
import type { ProductIndex } from '@/api/types'
import { useI18n } from '@/i18n'
import { catalogFilter, hostOf, safeEmail, safeHttpUrl } from '@/lib/links'
import { chipClass } from '../atoms/chipClass'
import { Icon } from '../atoms/Icon'
import { Panel } from '../molecules/Panel'
import { DownloadsPanel } from './DownloadsPanel'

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
  const labels = Object.entries(index.labels ?? {})
  const links = index.links.flatMap((l) => {
    const url = safeHttpUrl(l.url)
    return url ? [{ name: l.name || hostOf(url), url }] : []
  })

  return (
    <div className="space-y-4">
      <DownloadsPanel index={index} />
      <Panel title={t('product.details')}>
        <dl className="divide-y divide-line">
          {index.license && <Row label={t('product.license')}>{index.license}</Row>}
          <Row label={t('product.updated')}>{formatDate(index.updatedAt)}</Row>
          {index.owners.length > 0 && (
            <Row label={t('product.owners')}>
              <ul className="space-y-1">
                {index.owners.map((o) => {
                  const email = safeEmail(o.email)
                  return (
                    <li key={`${o.name}-${o.email ?? ''}`}>
                      <div>{o.name}</div>
                      {email && (
                        <a href={`mailto:${email}`} className="text-xs text-muted underline underline-offset-2 hover:text-ink">
                          {email}
                        </a>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Row>
          )}
          {index.keywords.length > 0 && (
            <Row label={t('product.keywords')}>
              <span className="flex flex-wrap gap-1.5">
                {index.keywords.map((k) => (
                  <Link
                    key={k}
                    to={catalogFilter('keyword', k)}
                    className={`${chipClass()} hover:bg-surface-2`}
                    title={t('product.filterBy', { value: k })}
                  >
                    {k}
                  </Link>
                ))}
              </span>
            </Row>
          )}
          {labels.length > 0 && (
            <Row label={t('product.labels')}>
              <span className="flex flex-wrap gap-1.5">
                {labels.map(([key, value]) => (
                  <Link
                    key={key}
                    to={catalogFilter('label', `${key}=${value}`)}
                    className={`${chipClass('outline', true)} hover:bg-surface-2`}
                    title={t('product.filterBy', { value: `${key}=${value}` })}
                  >
                    {key}={value}
                  </Link>
                ))}
              </span>
            </Row>
          )}
        </dl>
      </Panel>
      {links.length > 0 && (
        <Panel title={t('product.links')}>
          <ul className="divide-y divide-line">
            {links.map((l) => (
              <li key={l.url}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-4 py-2 hover:bg-surface-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate">{l.name}</span>
                    <span className="block truncate text-xs text-subtle">{hostOf(l.url)}</span>
                  </span>
                  <Icon name="external" size={14} className="shrink-0 text-subtle" />
                </a>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
