import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { currentReturnPath, LOGIN_PATH } from '@/auth/paths'
import { issuerLogoutProvider, sessionProvider, type Identity } from '@/auth/session'
import { registry } from '@/api/client'
import { publishEnabled } from '@/config'
import { useAsync } from '@/hooks/useAsync'
import { findMyPublications, SEARCH_BOUNDS } from '@/profile/publications'
import { ListSkeleton } from '@/components/organisms/Loading'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useI18n } from '@/i18n'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { Icon, type IconName } from '@/components/atoms/Icon'
import { CopyButton } from '@/components/molecules/CopyButton'
import { Panel } from '@/components/molecules/Panel'

/** Up to two letters for the avatar: the initials of the name, else its first letters. */
function initials(name: string): string {
  const words = name.split(/[\s._@-]+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)
  return letters.toUpperCase()
}

/** One permission and whether the account holds it. */
function Permission({ allowed, label, hint }: { allowed: boolean | null; label: string; hint: string }) {
  const icon: IconName = allowed === false ? 'close' : 'check'
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${
          allowed === false ? 'bg-surface-2 text-subtle' : 'bg-green-bg text-green-ink'
        }`}
      >
        <Icon name={icon} size={14} />
      </span>
      <div className="min-w-0">
        <div className={`text-sm font-medium ${allowed === false ? 'text-subtle line-through decoration-1' : ''}`}>{label}</div>
        <div className="text-xs text-subtle">{hint}</div>
      </div>
    </li>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-[170px_1fr] sm:gap-3">
      <dt className="text-sm text-subtle">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{children}</dd>
    </div>
  )
}

/**
 * The latest versions this person published, newest first. The search is bounded (SEARCH_BOUNDS):
 * the footer says how far it looked, so an empty list is not read as "never published".
 */
function MyPublications({ identity }: { identity: Identity }) {
  const { t, formatDate } = useI18n()
  const { state, retry } = useAsync(() => findMyPublications(registry, identity), [identity.subject, identity.tokenId])
  return (
    <Panel title={t('profile.pubs.title')}>
      {state.status === 'loading' && (
        <div className="p-4" aria-busy="true">
          <ListSkeleton rows={3} />
        </div>
      )}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-muted">
          {t('profile.pubs.error')}
          <Button size="sm" variant="ghost" icon="refresh" onClick={retry}>
            {t('common.retry')}
          </Button>
        </div>
      )}
      {state.status === 'ready' && state.data.items.length === 0 && (
        <p className="px-4 py-3 text-sm text-subtle">{state.data.bounded ? t('profile.pubs.none') : t('profile.pubs.noneAll')}</p>
      )}
      {state.status === 'ready' && state.data.items.length > 0 && (
        <ul className="divide-y divide-line">
          {state.data.items.map((publication) => (
            <li key={`${publication.product}/${publication.version}`}>
              <Link
                to={`/products/${encodeURIComponent(publication.product)}/versions/${encodeURIComponent(publication.version)}`}
                className="group flex items-center gap-3 px-4 py-3 hover:bg-surface-2"
              >
                <span className="grid size-8 shrink-0 place-items-center border border-line bg-surface-2 text-muted group-hover:text-ink">
                  <Icon name="inbox" size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{publication.displayName}</span>
                  {publication.displayName !== publication.product && (
                    <span className="block truncate font-mono text-xs text-subtle">{publication.product}</span>
                  )}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="flex items-center gap-1.5">
                    {publication.prerelease && <Chip>{t('common.prerelease')}</Chip>}
                    {publication.deprecated && <Chip>{t('common.deprecated')}</Chip>}
                    <Chip mono>{publication.version}</Chip>
                  </span>
                  <span className="text-xs text-subtle">{formatDate(publication.publishedAt)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {state.status === 'ready' && state.data.bounded && (
        <p className="border-t border-line px-4 py-2 text-xs text-subtle">
          {t('profile.pubs.bounds', { versions: SEARCH_BOUNDS.versions, products: SEARCH_BOUNDS.products })}
        </p>
      )}
    </Panel>
  )
}

/** The way the person signed in, in words. */
function useMethodLabel(identity: Identity): string {
  const { t } = useI18n()
  const provider = sessionProvider()
  switch (identity.method) {
    case 'oidc':
      return t('profile.method.oidc', { label: provider?.label ?? 'OpenID Connect' })
    case 'oauth2':
      return t('profile.method.oauth2', { label: provider?.label ?? 'OAuth2' })
    case 'basic':
      return t('profile.method.basic')
    case 'token':
      return t('profile.method.token')
    default:
      return identity.method
  }
}

/**
 * `/profile`: who the signed-in person is for the registry, what their account lets them do, and
 * shortcuts. It shows what `/whoami` says, and never anything about how the sign-in is kept.
 */
export function ProfilePage() {
  const { t } = useI18n()
  const { identity, logout } = useAuth()
  const location = useLocation()
  useDocumentTitle(t('profile.title'))
  if (!identity) return <Navigate to={`${LOGIN_PATH}?next=${encodeURIComponent(currentReturnPath(location, ''))}`} replace />
  return <Profile identity={identity} onLogout={() => void logout('/')} />
}

function Profile({ identity, onLogout }: { identity: Identity; onLogout: () => void }) {
  const { t } = useI18n()
  const method = useMethodLabel(identity)
  const provider = sessionProvider()
  const providerLogout = issuerLogoutProvider()
  const scopes = Array.isArray(identity.scopes) ? identity.scopes : null
  const has = (scope: string) => (scopes ? scopes.includes(scope) : null)
  const otherScopes = (scopes ?? []).filter((scope) => scope !== 'read' && scope !== 'publish')
  const roles = identity.roles ?? []
  const canPublish = has('publish') !== false

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <section className="flex flex-col gap-5 border border-line bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
        <div
          aria-hidden="true"
          className="grid size-16 shrink-0 place-items-center rounded-full bg-ink text-xl font-semibold tracking-wide text-canvas sm:size-20 sm:text-2xl"
        >
          {initials(identity.name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-subtle">{t('profile.title')}</p>
          <h1 className="mt-0.5 truncate text-2xl font-semibold">{identity.name}</h1>
          {identity.email && (
            <a href={`mailto:${identity.email}`} className="mt-0.5 block truncate text-sm text-muted hover:text-ink">
              {identity.email}
            </a>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip icon={<Icon name="shield" size={12} />}>{method}</Chip>
            {has('publish') && (
              <span className="inline-flex h-5 items-center border border-blue-ink/30 bg-blue-bg px-1.5 text-[11px] font-medium leading-none text-blue-ink">
                {t('profile.publisher')}
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <Panel title={t('profile.can.title')}>
          {scopes === null && <p className="px-4 pt-3 text-xs text-subtle">{t('profile.can.unknown')}</p>}
          <ul className="divide-y divide-line">
            <Permission allowed={has('read')} label={t('profile.can.read')} hint={t('profile.can.readHint')} />
            <Permission allowed={has('publish')} label={t('profile.can.publish')} hint={t('profile.can.publishHint')} />
          </ul>
          {otherScopes.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-line px-4 py-3">
              {otherScopes.map((scope) => (
                <Chip key={scope} mono>
                  {scope}
                </Chip>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={t('profile.roles.title')}>
          <div className="px-4 py-3">
            {roles.length === 0 ? (
              <p className="text-sm text-subtle">{t('profile.roles.none')}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {roles.map((role) => (
                  <Chip key={role} mono>
                    {role}
                  </Chip>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-subtle">{t('profile.roles.hint')}</p>
          </div>
        </Panel>
      </div>

      {canPublish && <MyPublications identity={identity} />}

      <Panel title={t('profile.identity.title')}>
        <dl className="divide-y divide-line">
          <Row label={t('profile.identity.name')}>{identity.name}</Row>
          {identity.email && <Row label={t('profile.identity.email')}>{identity.email}</Row>}
          <Row label={t('profile.identity.method')}>{method}</Row>
          {provider && <Row label={t('profile.identity.provider')}>{provider.label}</Row>}
          {identity.tokenId && (
            <Row label={t('profile.identity.tokenId')}>
              <span className="font-mono text-xs">{identity.tokenId}</span>
            </Row>
          )}
          <Row label={t('profile.identity.subject')}>
            <span className="flex items-center gap-1">
              <span className="min-w-0 break-all font-mono text-xs">{identity.subject}</span>
              <CopyButton text={identity.subject} />
            </span>
            <span className="mt-0.5 block text-xs text-subtle">{t('profile.identity.subjectHint')}</span>
          </Row>
        </dl>
      </Panel>

      <Panel title={t('profile.actions.title')}>
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          {publishEnabled && canPublish && (
            <Link to="/publish" className="group flex items-start gap-3 border border-line p-3 hover:border-ink">
              <Icon name="download" size={18} className="mt-0.5 rotate-180 text-muted group-hover:text-ink" />
              <span>
                <span className="block text-sm font-medium">{t('profile.actions.publish')}</span>
                <span className="block text-xs text-subtle">{t('profile.actions.publishHint')}</span>
              </span>
            </Link>
          )}
          <Link to="/" className="group flex items-start gap-3 border border-line p-3 hover:border-ink">
            <Icon name="search" size={18} className="mt-0.5 text-muted group-hover:text-ink" />
            <span>
              <span className="block text-sm font-medium">{t('profile.actions.catalog')}</span>
              <span className="block text-xs text-subtle">{t('profile.actions.catalogHint')}</span>
            </span>
          </Link>
          <div className="flex flex-col justify-between gap-2 border border-line p-3">
            <span className="text-xs text-subtle">
              {providerLogout ? t('profile.actions.logoutBoth', { label: providerLogout.label }) : t('profile.actions.logoutHint')}
            </span>
            <Button variant="outline" size="sm" icon="logout" onClick={onLogout}>
              {t('auth.logout')}
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  )
}
