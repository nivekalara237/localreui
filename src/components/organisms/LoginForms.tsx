import { useId, useState, type FormEvent } from 'react'
import {
  AuthDisabledError,
  HttpsRequiredError,
  OriginRefusedError,
  ProviderUnavailableError,
  SessionNotKeptError,
  TooManyAttemptsError,
  UnauthorizedError,
} from '@/api/errors'
import { useAuth } from '@/auth/context'
import { isValidUsername, type OidcProvider, type Scheme } from '@/auth/credentials'
import { useI18n, type MessageKey } from '@/i18n'
import { Button } from '../atoms/Button'
import { Field, inputClass } from '../molecules/Field'

const schemeLabel: Record<Scheme, MessageKey> = { basic: 'auth.basic', bearer: 'auth.bearer' }

interface Failure {
  key: MessageKey
  vars?: Record<string, string | number>
}

/** The reason a login failed, as a message. Never echoes what was typed. */
function failureOf(error: unknown): Failure {
  if (error instanceof UnauthorizedError) return { key: 'auth.invalid' }
  if (error instanceof AuthDisabledError) return { key: 'auth.disabled' }
  if (error instanceof OriginRefusedError) return { key: 'auth.originRefused' }
  if (error instanceof TooManyAttemptsError)
    return error.retryAfter === null ? { key: 'auth.tooManyLater' } : { key: 'auth.tooMany', vars: { seconds: error.retryAfter } }
  if (error instanceof HttpsRequiredError) return { key: 'auth.httpsRequired' }
  if (error instanceof SessionNotKeptError) return { key: 'auth.sessionNotKept' }
  if (error instanceof ProviderUnavailableError) return { key: 'auth.providerUnavailable' }
  return { key: 'auth.unreachable' }
}

function FailureMessage({ failure }: { failure: Failure | null }) {
  const { t } = useI18n()
  if (!failure) return null
  return (
    <p role="alert" className="text-sm text-red-ink">
      {t(failure.key, failure.vars)}
    </p>
  )
}

function UsernameField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const { t } = useI18n()
  const error = value && !isValidUsername(value) ? t('auth.invalidUsername') : undefined
  return (
    <Field id={id} label={t('auth.username')} error={error}>
      <input
        id={id}
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        className={inputClass}
      />
    </Field>
  )
}

function PasswordField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const { t } = useI18n()
  return (
    <Field id={id} label={t('auth.password')}>
      <input
        id={id}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </Field>
  )
}

/**
 * The Basic or token form, for the schemes the server offers. The credentials are checked by the
 * server before a session opens (src/auth/AuthProvider.tsx); the secret fields are emptied after a failure.
 */
export function CredentialsForm({ schemes, onDone }: { schemes: Scheme[]; onDone: () => void }) {
  const { t } = useI18n()
  const { login } = useAuth()
  const [scheme, setScheme] = useState<Scheme>(schemes[0] ?? 'basic')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const ids = useId()
  const ready = scheme === 'basic' ? isValidUsername(username) && password.length > 0 : token.trim().length > 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    setFailure(null)
    try {
      await login(scheme === 'basic' ? { scheme, username, password } : { scheme, token })
      onDone()
    } catch (error) {
      setFailure(failureOf(error))
      setPassword('')
      setToken('')
      setPending(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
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
          <UsernameField id={`${ids}-user`} value={username} onChange={setUsername} />
          <PasswordField id={`${ids}-password`} value={password} onChange={setPassword} />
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

      <FailureMessage failure={failure} />

      <Button type="submit" variant="solid" icon="lock" disabled={!ready || pending} aria-busy={pending} className="w-full">
        {pending ? t('auth.checking') : t('auth.submit')}
      </Button>
    </form>
  )
}

/** The form login of an OIDC issuer (`selfLogin`). The password field is emptied as soon as it is sent. */
export function ProviderForm({ provider, onDone }: { provider: OidcProvider; onDone: () => void }) {
  const { t } = useI18n()
  const { loginWithProvider } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const ids = useId()
  const ready = username.trim().length > 0 && password.length > 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    const sent = password
    setPassword('')
    setPending(true)
    setFailure(null)
    try {
      await loginWithProvider(provider, username.trim(), sent)
      onDone()
    } catch (error) {
      setFailure(failureOf(error))
      setPending(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit} noValidate aria-label={t('auth.providerForm', { label: provider.label })}>
      <Field id={`${ids}-user`} label={t('auth.username')}>
        <input
          id={`${ids}-user`}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={inputClass}
        />
      </Field>
      <PasswordField id={`${ids}-password`} value={password} onChange={setPassword} />
      <FailureMessage failure={failure} />
      <Button type="submit" variant="solid" icon="lock" disabled={!ready || pending} aria-busy={pending} className="w-full">
        {pending ? t('auth.checking') : t('auth.submit')}
      </Button>
    </form>
  )
}
