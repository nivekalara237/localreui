import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { isInsecureTransport, type OidcProvider, type Scheme } from '@/auth/credentials'
import { safeReturnPath, type LoginErrorCode } from '@/auth/paths'
import { getLoginOptions } from '@/auth/session'
import { apiBase, asset } from '@/config'
import { useI18n, type MessageKey } from '@/i18n'
import { Button } from '@/components/atoms/Button'
import { Notice } from '@/components/molecules/Notice'
import { LanguageSwitch, ThemeButton } from '@/components/molecules/Preferences'
import { CredentialsForm, ProviderForm } from '@/components/organisms/LoginForms'
import { LogoutNotice } from '@/components/organisms/LogoutNotice'

const loginErrorText: Record<LoginErrorCode, MessageKey> = {
  denied: 'auth.loginError.denied',
  expired: 'auth.loginError.expired',
  failed: 'auth.loginError.failed',
}

/** A thin rule with a word in the middle, between two ways to log in. */
function Separator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-subtle" role="separator">
      <span className="h-px flex-1 bg-line" />
      {label}
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}

/** Token before Basic, whatever the order the server gives. */
const tabSchemes = (schemes: Scheme[]) => (['bearer', 'basic'] as const).filter((scheme) => schemes.includes(scheme))

interface LoginTab {
  id: string
  label: string
  form: ReactNode
}

/**
 * The login forms as tabs (WAI-ARIA tabs: arrow keys, Home and End move between them). One form only:
 * no tab bar. Switching tabs unmounts the other forms, so what was typed there does not linger.
 */
function LoginTabs({ tabs, label }: { tabs: LoginTab[]; label: string }) {
  const [selected, setSelected] = useState(tabs[0].id)
  const ids = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const current = tabs.find((tab) => tab.id === selected) ?? tabs[0]
  if (tabs.length === 1) return <>{current.form}</>

  function onKeyDown(event: KeyboardEvent, index: number) {
    const last = tabs.length - 1
    const target = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key]
    if (target === undefined) return
    event.preventDefault()
    setSelected(tabs[target].id)
    buttons.current[target]?.focus()
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex border-b border-line">
        {tabs.map((tab, index) => {
          const active = tab.id === current.id
          return (
            <button
              key={tab.id}
              ref={(element) => {
                buttons.current[index] = element
              }}
              type="button"
              role="tab"
              id={`${ids}-tab-${tab.id}`}
              aria-selected={active}
              aria-controls={`${ids}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => setSelected(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`-mb-px min-w-0 flex-1 truncate border-b-2 px-2 pb-2 pt-1 text-[13px] font-medium ${
                active ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
              title={tab.label}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      <div role="tabpanel" id={`${ids}-panel`} aria-labelledby={`${ids}-tab-${current.id}`} className="pt-5">
        <div key={current.id}>{current.form}</div>
      </div>
    </div>
  )
}

/**
 * The login page, a page of its own (`/login?next=<path>`). It offers, from `GET /capabilities`: a
 * button per OIDC issuer with a redirect login on top, then tabs with a form per issuer with a form
 * login, the token form and the Basic form. Once logged in, the person goes back to `next`, the page they were on.
 */
export function LoginPage() {
  const { t } = useI18n()
  const { identity, required, loginError, redirectToProvider } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [redirecting, setRedirecting] = useState<string | null>(null)
  const next = safeReturnPath(searchParams.get('next'))
  const { schemes, providers } = getLoginOptions()

  if (identity) return <Navigate to={next} replace />

  const goBack = () => navigate(next, { replace: true })
  const redirectProviders = providers.filter((provider) => provider.redirect)
  const formProviders = providers.filter((provider) => provider.selfLogin)
  // One tab per form: the form login of each issuer, then the token, then Basic.
  const tabs: LoginTab[] = [
    ...formProviders.map((provider) => ({
      id: `provider-${provider.name}`,
      label: t('auth.providerForm', { label: provider.label }),
      form: <ProviderForm provider={provider} onDone={goBack} />,
    })),
    ...tabSchemes(schemes).map((scheme) => ({
      id: scheme,
      label: t(scheme === 'bearer' ? 'auth.tabToken' : 'auth.tabBasic'),
      form: <CredentialsForm schemes={[scheme]} onDone={goBack} />,
    })),
  ]
  const asksPassword = formProviders.length > 0 || schemes.includes('basic')
  const insecure = asksPassword && isInsecureTransport(apiBase, window.location.href)

  function redirect(provider: OidcProvider) {
    setRedirecting(provider.name)
    redirectToProvider(provider, next)
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <div className="flex h-14 items-center px-4">
        <Link to="/" className="mr-auto flex items-center gap-2.5">
          <img src={asset('logo-light.svg')} alt="" className="size-7 dark:hidden" />
          <img src={asset('logo-dark.svg')} alt="" className="hidden size-7 dark:block" />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight">Local Registry</span>
        </Link>
        <LanguageSwitch />
        <ThemeButton />
      </div>

      <main id="main" className="flex flex-1 items-start justify-center px-4 pb-16 pt-[8vh]">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold">{t('auth.title')}</h1>
          <p className="mt-2 leading-relaxed text-muted">{required ? t('auth.description') : t('auth.descriptionOptional')}</p>

          <div className="mt-6 space-y-3 empty:hidden">
            <LogoutNotice />
            {loginError && (
              <Notice tone="warning" title={t('auth.loginErrorTitle')}>
                {t(loginErrorText[loginError])}
              </Notice>
            )}
            {insecure && (
              <Notice tone="security" title={t('auth.insecureTitle')}>
                {t('auth.insecureText')}
              </Notice>
            )}
          </div>

          <div className="mt-6 space-y-6">
            {redirectProviders.length === 0 && tabs.length === 0 && <p className="text-sm text-muted">{t('auth.noMethod')}</p>}

            {redirectProviders.length > 0 && (
              <div className="space-y-2">
                {redirectProviders.map((provider) => (
                  <Button
                    key={provider.name}
                    variant="solid"
                    icon="user"
                    className="w-full"
                    disabled={redirecting !== null}
                    aria-busy={redirecting === provider.name}
                    onClick={() => redirect(provider)}
                  >
                    {redirecting === provider.name ? t('auth.redirecting') : t('auth.withProvider', { label: provider.label })}
                  </Button>
                ))}
              </div>
            )}

            {tabs.length > 0 && (
              <section className="space-y-4">
                {redirectProviders.length > 0 && <Separator label={t('auth.or')} />}
                <LoginTabs tabs={tabs} label={t('auth.method')} />
              </section>
            )}
          </div>

          {!required && (
            <p className="mt-8 text-center text-sm">
              <Link to={next} className="text-muted underline underline-offset-4 hover:text-ink">
                {t('auth.continueWithout')}
              </Link>
            </p>
          )}
        </div>
      </main>
    </div>
  )
}
