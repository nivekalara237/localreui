import { Outlet } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { useI18n } from '@/i18n'
import { AppFooter } from '@/components/organisms/AppFooter'
import { AppHeader } from '@/components/organisms/AppHeader'
import { LoginPanel } from '@/components/organisms/LoginPanel'

export function RootLayout() {
  const { t } = useI18n()
  const { identity, required, generation } = useAuth()
  const loginNeeded = required !== null && identity === null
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
        {loginNeeded ? <LoginPanel schemes={required} /> : <Outlet key={generation} />}
      </main>
      <AppFooter />
    </div>
  )
}
