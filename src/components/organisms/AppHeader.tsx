import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { currentReturnPath, LOGIN_PATH } from '@/auth/paths'
import { offersLogin } from '@/auth/session'
import { asset, links, publishEnabled } from '@/config'
import { useI18n } from '@/i18n'
import { LinkButton } from '../atoms/Button'
import { LanguageSwitch, ThemeButton } from '../molecules/Preferences'
import { GithubIcon } from '../atoms/GithubIcon'
import { UserMenu } from './UserMenu'

export function AppHeader() {
  const { t } = useI18n()
  const { identity } = useAuth()
  const location = useLocation()
  // Hidden for a caller the server does not let publish; shown when the server says nothing.
  const mayPublish = !(identity && Array.isArray(identity.scopes) && !identity.scopes.includes('publish'))
  const onLoginPage = location.pathname === LOGIN_PATH
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-6xl items-center px-4">
        <Link to="/" className="flex items-center gap-2.5">
          <img src={asset('logo-light.svg')} alt="" className="size-7 dark:hidden" />
          <img src={asset('logo-dark.svg')} alt="" className="hidden size-7 dark:block" />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight">Local Registry</span>
        </Link>
        <span className="mr-auto sm:hidden" />
        <nav className="ml-8 mr-auto hidden items-center gap-1 sm:flex" aria-label={t('nav.links')}>
          {[
            [t('nav.docs'), links.docs],
            [t('nav.api'), links.api],
          ].map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" className="px-3 py-1.5 text-sm text-muted hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        {publishEnabled && mayPublish && (
          <Link
            to="/publish"
            className="mr-3 hidden h-8 items-center border border-ink px-3 text-[13px] font-medium hover:bg-ink hover:text-canvas sm:inline-flex"
          >
            {t('nav.publish')}
          </Link>
        )}
        <UserMenu />
        {!identity && !onLoginPage && offersLogin() && (
          <LinkButton
            to={`${LOGIN_PATH}?next=${encodeURIComponent(currentReturnPath(location, ''))}`}
            variant="ghost"
            size="sm"
            icon="user"
            className="mr-2"
          >
            {t('nav.login')}
          </LinkButton>
        )}
        <LanguageSwitch />
        <a
          href={links.github}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('nav.github')}
          title={t('nav.github')}
          className="grid size-9 place-items-center rounded text-muted hover:bg-surface-2 hover:text-ink"
        >
          <GithubIcon />
        </a>
        <ThemeButton />
      </div>
    </header>
  )
}
