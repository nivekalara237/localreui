import { Outlet } from 'react-router-dom'
import { AppFooter } from '@/components/organisms/AppFooter'
import { AppHeader } from '@/components/organisms/AppHeader'

export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <AppFooter />
    </div>
  )
}
