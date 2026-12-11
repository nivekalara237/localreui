import { NotFoundError, RegistryUnavailableError } from '@/api/errors'
import { useI18n } from '@/i18n'
import { LinkButton, Button } from '../atoms/Button'
import { StatePanel } from '../molecules/StatePanel'

export function NotFoundState({ resource }: { resource?: string }) {
  const { t } = useI18n()
  return (
    <StatePanel
      code="404"
      title={t('error.notFound.title')}
      description={
        resource ? t('error.notFound.resource', { resource }) : t('error.notFound.default')
      }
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

export function UnavailableState({ error, onRetry }: UnavailableStateProps) {
  const { t } = useI18n()
  const reason = error instanceof RegistryUnavailableError ? error : undefined
  return (
    <StatePanel
      code="503"
      title={t('error.unavailable.title')}
      description={t('error.unavailable.description')}
      details={
        reason && (
          <dl className="grid grid-cols-[110px_1fr] gap-y-1.5 border border-line bg-surface px-4 py-3 text-xs">
            <dt className="text-subtle">{t('error.unavailable.endpoint')}</dt>
            <dd className="font-mono">{reason.endpoint}</dd>
            <dt className="text-subtle">{t('error.unavailable.detail')}</dt>
            <dd>
              {reason.status
                ? t('error.unavailable.status', { status: reason.status })
                : t('error.unavailable.noResponse')}
            </dd>
          </dl>
        )
      }
      actions={
        <>
          {onRetry ? (
            <Button variant="solid" icon="refresh" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : (
            <LinkButton to="/" variant="solid" icon="refresh">
              {t('common.retry')}
            </LinkButton>
          )}
          <LinkButton to="/">{t('catalog.title')}</LinkButton>
        </>
      }
    />
  )
}

export function ErrorState({ error, onRetry, resource }: { error: unknown; onRetry?: () => void; resource?: string }) {
  if (error instanceof NotFoundError) return <NotFoundState resource={resource ?? error.resource} />
  return <UnavailableState error={error} onRetry={onRetry} />
}
