import { NotFoundError, RegistryUnavailableError, UnauthorizedError } from '@/api/errors'
import { useI18n } from '@/i18n'
import { LinkButton, Button } from '../atoms/Button'
import { StatePanel } from '../molecules/StatePanel'

export function NotFoundState({ message }: { message?: string }) {
  const { t } = useI18n()
  return (
    <StatePanel
      code="404"
      title={t('error.notFound.title')}
      description={message ?? t('error.notFound.default')}
      actions={
        <LinkButton to="/" variant="solid" icon="arrowLeft">
          {t('error.notFound.back')}
        </LinkButton>
      }
    />
  )
}

interface UnavailableStateProps {
  error?: unknown
  onRetry?: () => void
}

/**
 * §6: a 5xx answer ("does not respond correctly") or no answer at all ("cannot reach").
 * The server gives no detail for a 5xx, so none is made up: only the status and the address, for support.
 */
export function UnavailableState({ error, onRetry }: UnavailableStateProps) {
  const { t } = useI18n()
  const reason = error instanceof RegistryUnavailableError ? error : undefined
  const answered = Boolean(reason?.status)
  return (
    <StatePanel
      code={reason?.status ? String(reason.status) : undefined}
      title={answered ? t('error.server.title') : t('error.network.title')}
      description={answered ? t('error.server.description') : t('error.network.description')}
      details={
        reason && (
          <details className="border border-line bg-surface px-4 py-2 text-xs">
            <summary className="cursor-pointer text-muted">{t('error.technical')}</summary>
            <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1.5">
              <dt className="text-subtle">{t('error.unavailable.endpoint')}</dt>
              <dd className="break-all font-mono">{reason.endpoint}</dd>
              <dt className="text-subtle">{t('error.unavailable.detail')}</dt>
              <dd>{reason.status ? t('error.unavailable.status', { status: reason.status }) : t('error.unavailable.noResponse')}</dd>
            </dl>
          </details>
        )
      }
      actions={
        <>
          {onRetry ? (
            <Button variant="solid" icon="refresh" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : (
            <Button variant="solid" icon="refresh" onClick={() => window.location.reload()}>
              {t('common.retry')}
            </Button>
          )}
          <LinkButton to="/">{t('catalog.title')}</LinkButton>
        </>
      }
    />
  )
}

/** `notFound`: the §6 message for the missing resource (product or version). */
export function ErrorState({ error, onRetry, notFound }: { error: unknown; onRetry?: () => void; notFound?: string }) {
  if (error instanceof NotFoundError) return <NotFoundState message={notFound} />
  // The login screen replaces the page (RootLayout): this only shows for an instant.
  if (error instanceof UnauthorizedError) return null
  return <UnavailableState error={error} onRetry={onRetry} />
}
