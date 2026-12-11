import { Link } from 'react-router-dom'
import type { ProductIndex } from '@/api/types'
import { useI18n } from '@/i18n'
import { Notice } from '../molecules/Notice'
import { versionPath } from './ReleaseHeader'

interface Flags {
  version: string
  deprecated: boolean
  prerelease: boolean
  securityUpdates: boolean
}

/**
 * Visible warnings for a version (rule 5): a deprecated version or a pre-release is never offered
 * without one. `security` adds the security-fix banner, shown on the version page.
 */
export function ReleaseWarnings({ release: r, index, security = true }: { release: Flags; index: ProductIndex; security?: boolean }) {
  const { t } = useI18n()
  const toLatest =
    index.latest && index.latest !== r.version ? (
      <Link to={versionPath(index.product, index.latest)} className="font-medium underline underline-offset-2">
        {t('release.seeLatest', { version: index.latest })}
      </Link>
    ) : null

  return (
    <>
      {r.deprecated && (
        <Notice tone="warning" title={t('release.deprecatedTitle', { version: r.version })}>
          {t('release.deprecatedText')} {toLatest}
        </Notice>
      )}
      {r.prerelease && (
        <Notice tone="info" title={t('release.prereleaseTitle', { version: r.version })}>
          {t('release.prereleaseText')} {toLatest}
        </Notice>
      )}
      {security && r.securityUpdates && (
        <Notice tone="security" title={t('release.securityTitle')}>
          {t('release.securityText')}
        </Notice>
      )}
    </>
  )
}
