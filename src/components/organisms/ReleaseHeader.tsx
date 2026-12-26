import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { ProductIndex, Release } from '@/api/types'
import { describePublisher } from '@/auth/credentials'
import { useI18n } from '@/i18n'
import { versionPath } from '@/lib/paths'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'
import { CopyButton } from '../molecules/CopyButton'

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className="mt-0.5 flex min-w-0 items-center gap-1 break-words">{children}</dd>
    </div>
  )
}

export function ReleaseHeader({ release: r, index }: { release: Release; index: ProductIndex }) {
  const { t, formatDateTime } = useI18n()
  const previousKnown = r.previousTag && index.versions.some((v) => v.version === r.previousTag)

  return (
    <header className="border border-line bg-surface px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-mono text-xl font-semibold">{r.version}</h2>
        {r.version === index.latest && <Chip variant="solid">{t('common.latest')}</Chip>}
        {r.prerelease && <Chip>{t('common.prerelease')}</Chip>}
        {r.deprecated && <Chip>{t('common.deprecated')}</Chip>}
        {r.securityUpdates && <Chip icon={<Icon name="shield" size={11} />}>{t('common.security')}</Chip>}
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        <Item label={t('release.publishedAt')}>
          <time dateTime={r.publishedAt}>{formatDateTime(r.publishedAt)}</time>
        </Item>
        {r.builtAt && (
          <Item label={t('release.builtAt')}>
            <time dateTime={r.builtAt}>{formatDateTime(r.builtAt)}</time>
          </Item>
        )}
        {r.tag && r.tag !== r.version && (
          <Item label={t('release.tag')}>
            <span className="font-mono text-[13px]">{r.tag}</span>
          </Item>
        )}
        {r.commit && (
          <Item label={t('release.commit')}>
            <span className="font-mono text-[13px]" title={r.commit}>
              {r.commit.slice(0, 12)}
            </span>
            <CopyButton text={r.commit} />
          </Item>
        )}
        {r.previousTag && (
          <Item label={t('release.previous')}>
            {previousKnown ? (
              <Link to={versionPath(r.product, r.previousTag)} className="font-mono text-[13px] underline underline-offset-2">
                {r.previousTag}
              </Link>
            ) : (
              <span className="font-mono text-[13px]">{r.previousTag}</span>
            )}
          </Item>
        )}
        <Item label={t('release.publishedBy')}>
          <Publisher publishedBy={r.publishedBy} />
        </Item>
      </dl>
    </header>
  )
}

/**
 * `basic:alice` is a user, `oauth2:<issuer>:<subject>` an account of an identity provider, a 12-hex
 * identifier the upload token. Shown as text only (rule 10).
 */
function Publisher({ publishedBy }: { publishedBy: string }) {
  const { t } = useI18n()
  const publisher = describePublisher(publishedBy)
  if (publisher.kind === 'user')
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px]" title={t('release.publishedByUserHint')}>
        <Icon name="user" size={14} className="text-subtle" />
        <span className="font-medium">{publisher.name}</span>
        <span className="text-subtle">{t('release.publishedByUser')}</span>
      </span>
    )
  if (publisher.kind === 'account')
    return (
      <span
        className="inline-flex min-w-0 items-center gap-1.5 text-[13px]"
        title={t('release.publishedByAccountHint', { issuer: publisher.issuer, subject: publisher.subject })}
      >
        <Icon name="user" size={14} className="shrink-0 text-subtle" />
        <span className="max-w-[16rem] truncate font-mono">{publisher.subject}</span>
        <span className="shrink-0 text-subtle">({publisher.issuer})</span>
      </span>
    )
  if (publisher.kind === 'token')
    return (
      <span className="font-mono text-[13px]" title={t('release.publishedByHint')}>
        {t('release.publishedByToken', { id: publisher.id })}
      </span>
    )
  return <span className="font-mono text-[13px]">{publisher.value}</span>
}
