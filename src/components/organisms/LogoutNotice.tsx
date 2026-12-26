import { useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { currentReturnPath } from '@/auth/paths'
import { issuerLogoutProvider } from '@/auth/session'
import { useI18n } from '@/i18n'
import { Button } from '../atoms/Button'
import { Notice } from '../molecules/Notice'

/**
 * What came of a logout at the OIDC issuer: signed out of both, or refused by the server, in which
 * case the registry session is still open and the person may end it here only.
 */
export function LogoutNotice() {
  const { t } = useI18n()
  const { logoutOutcome, identity, logout, dismissLogoutOutcome } = useAuth()
  const location = useLocation()
  if (logoutOutcome === null) return null
  // The failure ends once the person is signed out anyway (here, or in another tab).
  if (logoutOutcome === 'failed' && !identity) return null

  const close = (
    <Button
      variant="ghost"
      size="sm"
      iconOnly
      icon="close"
      onClick={dismissLogoutOutcome}
      aria-label={t('auth.dismiss')}
      title={t('auth.dismiss')}
    />
  )
  if (logoutOutcome === 'done')
    return (
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Notice tone="info" title={t('auth.loggedOut')} />
        </div>
        {close}
      </div>
    )

  const provider = issuerLogoutProvider()
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <Notice
          tone="warning"
          title={provider ? t('auth.providerLogoutFailed', { label: provider.label }) : t('auth.providerLogoutFailedAny')}
        >
          <p>{t('auth.providerLogoutStillOpen')}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => void logout(currentReturnPath(location, ''), true)}>
            {t('auth.logoutRegistry')}
          </Button>
        </Notice>
      </div>
      {close}
    </div>
  )
}
