import { Link } from 'react-router-dom'
import { useI18n, type MessageKey } from '@/i18n'
import type { Draft } from '@/publish/draft'
import { fileError } from '@/publish/files'
import { looksLikePrerelease } from '@/publish/names'
import { toYaml } from '@/publish/registryYaml'
import type { PlannedRequest, Progress } from '@/publish/simulation'
import { useUploadToken } from '@/publish/tokenContext'
import { Button } from '../atoms/Button'
import { Chip } from '../atoms/Chip'
import { CodeBlock } from '../molecules/CodeBlock'
import { Notice } from '../molecules/Notice'
import { Panel } from '../molecules/Panel'
import { TokenPanel } from './TokenPanel'

/** Why a live publish stopped: the request of the plan that failed, a message key, the server's words. */
export interface RunFailure {
  step: number
  key:
    | 'publish.run.err.session'
    | 'publish.run.err.forbidden'
    | 'publish.run.err.published'
    | 'publish.run.err.refused'
    | 'publish.run.err.unavailable'
  /** The server's `{"error"}`, shown as text only. */
  detail?: string
}

export type RunState =
  | { status: 'idle' }
  | { status: 'running'; progress: Progress }
  | { status: 'done'; live: boolean }
  | { status: 'failed'; failure: RunFailure }
  | { status: 'cancelled' }

interface StepReviewProps {
  draft: Draft
  plan: PlannedRequest[]
  run: RunState
  /** The publish is sent to the registry with the cookie session (no upload token). */
  live: boolean
  /** Live mode: a session that may publish. */
  canPublish: boolean
  onLatest: (latest: boolean) => void
  onPublish: () => void
  onCancel: () => void
  onRestart: () => void
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 px-4 py-2.5">
      <dt className="text-subtle">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

export function StepReview({ draft: d, plan, run, live, canPublish, onLatest, onPublish, onCancel, onRestart }: StepReviewProps) {
  const { t, formatSize } = useI18n()
  const { token } = useUploadToken()
  const files = d.files.filter((f) => !fileError(f, d.files))
  const size = files.reduce((sum, f) => sum + f.file.size, 0)
  const yaml = d.cardMode === 'form' ? toYaml(d.card) : (d.cardFile?.text ?? '')
  const deprecated = d.cardMode === 'form' && d.card.deprecated

  if (run.status === 'done')
    return (
      <Panel title={run.live ? t('publish.done.liveTitle') : t('publish.done.title')}>
        <div className="space-y-4 p-5">
          {run.live ? (
            <Notice tone="info" title={t('publish.done.live', { product: d.product, version: d.version })}>
              {d.latest ? t('publish.done.liveLatest') : t('publish.done.liveNotLatest')}
            </Notice>
          ) : (
            <Notice tone="info" title={t('publish.done.simulated')}>
              {t('publish.done.simulatedText', { product: d.product, version: d.version })}
            </Notice>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="solid" onClick={onRestart}>
              {t('publish.done.again')}
            </Button>
            <Link
              to={`/products/${encodeURIComponent(d.product)}`}
              className="inline-flex h-9 items-center border border-line-strong px-4 text-sm font-medium hover:border-ink"
            >
              {t('publish.done.toProduct')}
            </Link>
          </div>
        </div>
      </Panel>
    )

  const running = run.status === 'running'
  return (
    <div className="space-y-4">
      <Panel title={t('publish.step.review')}>
        <dl className="divide-y divide-line text-sm">
          <Item label={t('publish.review.product')}>
            <span className="font-mono">{d.product}</span>
            {d.mode === 'new' && (
              <span className="ml-2">
                <Chip>{t('publish.review.newProduct')}</Chip>
              </span>
            )}
          </Item>
          <Item label={t('common.version')}>
            <span className="font-mono">{d.version}</span>
            {looksLikePrerelease(d.version) && (
              <span className="ml-2">
                <Chip>{t('common.prerelease')}</Chip>
              </span>
            )}
            {deprecated && (
              <span className="ml-2">
                <Chip>{t('common.deprecated')}</Chip>
              </span>
            )}
          </Item>
          <Item label={t('publish.review.files')}>
            {t('publish.files.count', { count: files.length })} · {formatSize(size)}
          </Item>
          <Item label={t('publish.review.latest')}>
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-ink"
                checked={d.latest}
                disabled={running}
                onChange={(e) => onLatest(e.target.checked)}
              />
              <span>
                {t('publish.review.latestLabel')}
                <span className="block text-xs text-subtle">{t('publish.review.latestHint')}</span>
              </span>
            </label>
          </Item>
        </dl>
        {d.latest && (looksLikePrerelease(d.version) || deprecated) && (
          <div className="px-4 pb-4">
            <Notice tone="warning" title={t('publish.review.latestWarning')} />
          </div>
        )}
      </Panel>

      <Panel title={t('publish.review.immutableTitle')}>
        <p className="px-4 py-3 text-sm text-muted">{t('publish.review.immutable')}</p>
      </Panel>

      <details className="border border-line bg-surface">
        <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-semibold">registry.yaml</summary>
        <div className="border-t border-line p-3">
          <CodeBlock code={yaml} />
        </div>
      </details>

      <details className="border border-line bg-surface">
        <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-semibold">
          {t('publish.review.plan', { count: plan.length })}
        </summary>
        <ol className="divide-y divide-line border-t border-line font-mono text-xs">
          {plan.map((r, i) => {
            const reached = running ? run.progress.step : run.status === 'failed' ? run.failure.step : -1
            const state = i < reached ? 'done' : i === reached ? (run.status === 'failed' ? 'failed' : 'current') : 'todo'
            return (
              <li
                key={i}
                className={`flex flex-wrap items-center gap-2 px-4 py-2 ${state === 'current' || state === 'failed' ? 'bg-surface-2' : ''}`}
              >
                <span className="w-5 text-subtle">{state === 'done' ? '✓' : state === 'failed' ? '✕' : i + 1}</span>
                <span className="w-12 font-semibold">{r.method}</span>
                <span className="min-w-0 flex-1 break-all">{r.path}</span>
                {r.note && <span className="font-sans text-subtle">{t(r.note.key as MessageKey, r.note.vars)}</span>}
              </li>
            )
          })}
        </ol>
      </details>

      {!live && <TokenPanel />}

      {run.status === 'failed' && (
        <div role="alert">
          <Notice tone="security" title={t(run.failure.key)}>
            <p className="break-all font-mono text-xs">
              {plan[run.failure.step]?.method} {plan[run.failure.step]?.path}
            </p>
            {run.failure.key === 'publish.run.err.session' && <p className="mt-1">{t('publish.run.err.sessionHint')}</p>}
            {run.failure.detail && <p className="mt-1 break-words">{t('publish.run.serverSaid', { message: run.failure.detail })}</p>}
            <p className="mt-1">{t('publish.run.stagedKept')}</p>
          </Notice>
        </div>
      )}
      {run.status === 'cancelled' && (
        <Notice tone="warning" title={t('publish.run.cancelled')}>
          {t('publish.run.stagedKept')}
        </Notice>
      )}

      {running ? (
        <div className="space-y-2 border border-line bg-surface p-4" aria-live="polite">
          <div className="flex items-center justify-between text-sm">
            <span>{t('publish.run.step', { step: Math.min(run.progress.step + 1, run.progress.total), total: run.progress.total })}</span>
            <Button size="sm" variant="ghost" onClick={onCancel}>
              {t('publish.run.cancel')}
            </Button>
          </div>
          <div
            className="h-2 bg-surface-2"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={run.progress.total}
            aria-valuenow={run.progress.step}
          >
            <div
              className="h-full bg-ink transition-all"
              style={{ width: `${((run.progress.step + run.progress.percent / 100) / run.progress.total) * 100}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {!live && !token && <span className="text-xs text-subtle">{t('publish.review.needToken')}</span>}
          {live && !canPublish && <span className="text-xs text-subtle">{t('publish.review.needSession')}</span>}
          <Button variant="solid" icon="download" className="[&>svg]:rotate-180" disabled={live ? !canPublish : !token} onClick={onPublish}>
            {run.status === 'failed' || run.status === 'cancelled' ? t('publish.run.retry') : t('publish.review.publish')}
          </Button>
        </div>
      )}
    </div>
  )
}
