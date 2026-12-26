import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { currentReturnPath, LOGIN_PATH } from '@/auth/paths'
import { useI18n } from '@/i18n'
import { AppFooter } from '@/components/organisms/AppFooter'
import { AppHeader } from '@/components/organisms/AppHeader'
import { LogoutNotice } from '@/components/organisms/LogoutNotice'

export function RootLayout() {
  const { t } = useI18n()
  const { identity, required, generation, loginError } = useAuth()
  const location = useLocation()
  // A refused read (401), or an OIDC redirect that came back with an error: the login page takes
  // over, and brings the person back to this page afterwards.
  if (identity === null && (required !== null || loginError !== null))
    return <Navigate to={`${LOGIN_PATH}?next=${encodeURIComponent(currentReturnPath(location, ''))}`} replace />
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-50 bg-surface px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:border focus:border-ink"
      >
        {t('nav.skip')}
      </a>
      <AppHeader />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <div className="mx-auto max-w-6xl px-4 pt-4 empty:hidden">
          <LogoutNotice />
        </div>
        <Outlet key={generation} />
      </main>
      <AppFooter />
    </div>
  )
}
