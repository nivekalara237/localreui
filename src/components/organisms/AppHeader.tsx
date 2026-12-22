import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { asset, links, publishEnabled } from '@/config'
import { useI18n } from '@/i18n'
import { locales, type Locale } from '@/i18n'
import { useTheme } from '@/hooks/useTheme'
import { Button } from '../atoms/Button'
import { GithubIcon } from '../atoms/GithubIcon'
import { Icon } from '../atoms/Icon'

export function AppHeader() {
  const { dark, toggle } = useTheme()
  const { t, locale, setLocale } = useI18n()
  const { identity, logout } = useAuth()
  const themeLabel = dark ? t('nav.themeLight') : t('nav.themeDark')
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
        {publishEnabled && (
          <Link
            to="/publish"
            className="mr-3 hidden h-8 items-center border border-ink px-3 text-[13px] font-medium hover:bg-ink hover:text-canvas sm:inline-flex"
          >
            {t('nav.publish')}
          </Link>
        )}
        {identity && (
          <div className="mr-3 flex items-center gap-1 border-r border-line pr-3">
            <span
              className="flex max-w-[10rem] items-center gap-1.5 text-[13px] text-muted"
              title={t('auth.signedIn', { name: identity.name, method: identity.method })}
            >
              <Icon name="user" size={16} className="shrink-0" />
              <span className="truncate">{identity.name}</span>
              <span className="hidden font-mono text-[11px] uppercase text-subtle md:inline">{identity.method}</span>
            </span>
            <Button
              variant="ghost"
              iconOnly
              icon="logout"
              onClick={() => void logout()}
              aria-label={t('auth.logout')}
              title={t('auth.logout')}
            />
          </div>
        )}
        <div className="mr-2 flex" role="group" aria-label={t('nav.language')}>
          {(Object.keys(locales) as Locale[]).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={locale === l}
              onClick={() => setLocale(l)}
              className={`h-7 border px-2 font-mono text-[11px] font-medium uppercase ${
                locale === l ? 'border-ink bg-ink text-canvas' : 'border-line-strong text-muted hover:text-ink'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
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
        <Button variant="ghost" iconOnly icon={dark ? 'sun' : 'moon'} onClick={toggle} aria-label={themeLabel} title={themeLabel} />
      </div>
    </header>
  )
}
