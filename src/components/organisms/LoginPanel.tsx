import { useId, useState, SubmitEvent } from 'react'
import {
	AuthDisabledError,
	HttpsRequiredError,
	SessionNotKeptError,
	TooManyAttemptsError,
	UnauthorizedError
} from '@/api/errors'
import { useAuth } from '@/auth/context'
import { isInsecureTransport, isValidUsername, type Scheme } from '@/auth/credentials'
import { apiBase } from '@/config'
import { useI18n, type MessageKey } from '@/i18n'
import { Button } from '../atoms/Button'
import { Field, inputClass } from '../molecules/Field'
import { Notice } from '../molecules/Notice'

const schemeLabel: Record<Scheme, MessageKey> = { basic: 'auth.basic', bearer: 'auth.bearer' }

interface Failure {
  key: MessageKey
  vars?: Record<string, string | number>
}

/** The reason a login failed, as a message. Never echoes what was typed. */
function failureOf(error: unknown): Failure {
  if (error instanceof UnauthorizedError) return { key: 'auth.invalid' }
  if (error instanceof AuthDisabledError) return { key: 'auth.disabled' }
  if (error instanceof TooManyAttemptsError)
    return error.retryAfter === null ? { key: 'auth.tooManyLater' } : { key: 'auth.tooMany', vars: { seconds: error.retryAfter } }
  if (error instanceof HttpsRequiredError) return { key: 'auth.httpsRequired' }
  if (error instanceof SessionNotKeptError) return { key: 'auth.sessionNotKept' }
  return { key: 'auth.unreachable' }
}

/**
 * Shown in place of the page when a read answered 401 (`--anonymous-read=false`).
 * Offers the schemes the server announced; the credentials are checked by the server before a session
 * opens (src/auth/AuthProvider.tsx). The fields are emptied once the login is done.
 */
export function LoginPanel({ schemes }: { schemes: Scheme[] }) {
  const { t } = useI18n()
  const { login } = useAuth()
  const [scheme, setScheme] = useState<Scheme>(schemes[0] ?? 'basic')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const ids = useId()
  const insecure = isInsecureTransport(apiBase, window.location.href)

  const usernameError = username && !isValidUsername(username) ? t('auth.invalidUsername') : undefined
  const ready = scheme === 'basic' ? isValidUsername(username) && password.length > 0 : token.trim().length > 0

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    setFailure(null)
    try {
      await login(scheme === 'basic' ? { scheme, username, password } : { scheme, token })
    } catch (error) {
      setFailure(failureOf(error))
      setPassword('')
      setToken('')
      setPending(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mt-3 text-2xl font-semibold">{t('auth.title')}</h1>
      <p className="mt-2 leading-relaxed text-muted">{t('auth.description')}</p>

      {insecure && (
        <div className="mt-5">
          <Notice tone="security" title={t('auth.insecureTitle')}>
            {t('auth.insecureText')}
          </Notice>
        </div>
      )}

      <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
        {schemes.length > 1 && (
          <div className="flex" role="group" aria-label={t('auth.method')}>
            {schemes.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scheme === s}
                onClick={() => {
                  setScheme(s)
                  setFailure(null)
                }}
                className={`h-8 flex-1 border px-3 text-[13px] font-medium ${
                  scheme === s ? 'border-ink bg-ink text-canvas' : 'border-line-strong text-muted hover:text-ink'
                }`}
              >
                {t(schemeLabel[s])}
              </button>
            ))}
          </div>
        )}

        {scheme === 'basic' ? (
          <>
            <Field id={`${ids}-user`} label={t('auth.username')} error={usernameError}>
              <input
                id={`${ids}-user`}
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                aria-invalid={Boolean(usernameError)}
                className={inputClass}
              />
            </Field>
            <Field id={`${ids}-password`} label={t('auth.password')}>
              <input
                id={`${ids}-password`}
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </Field>
          </>
        ) : (
          <Field id={`${ids}-token`} label={t('auth.token')} hint={t('auth.tokenHint')}>
            <input
              id={`${ids}-token`}
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
        )}

        {failure && (
          <p role="alert" className="text-sm text-red-ink">
            {t(failure.key, failure.vars)}
          </p>
        )}

        <Button type="submit" variant="solid" icon="lock" disabled={!ready || pending} aria-busy={pending} className="w-full">
          {pending ? t('auth.checking') : t('auth.submit')}
        </Button>
      </form>
    </div>
  )
}
