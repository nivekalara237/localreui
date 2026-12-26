import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { registry } from '@/api/client'
import { RegistryUnavailableError, WriteRefusedError } from '@/api/errors'
import { useAuth } from '@/auth/context'
import { currentReturnPath, LOGIN_PATH } from '@/auth/paths'
import { usesCookieSession, type Identity } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useI18n } from '@/i18n'
import { cardReady, emptyDraft, productIssue, versionIssue, type Draft } from '@/publish/draft'
import { fileError, stage, versionIssues, type Issue } from '@/publish/files'
import { sha256 } from '@/publish/hash'
import { looksLikePrerelease } from '@/publish/names'
import { cardFromIndex, emptyCard, toYaml } from '@/publish/registryYaml'
import { requestPlan, simulatePublish, type Progress } from '@/publish/simulation'
import { PublishStepError, publishVersion } from '@/publish/upload'
import { TokenProvider } from '@/publish/token'
import { Button, LinkButton } from '@/components/atoms/Button'
import { Notice } from '@/components/molecules/Notice'
import { Stepper } from '@/components/molecules/Stepper'
import { Async } from '@/components/organisms/Async'
import { ListSkeleton } from '@/components/organisms/Loading'
import { StepCard } from '@/components/publish/StepCard'
import { StepFiles } from '@/components/publish/StepFiles'
import { StepReview, type RunFailure, type RunState } from '@/components/publish/StepReview'
import { StepTarget } from '@/components/publish/StepTarget'
import type { ProductSummary } from '@/api/types'

/** What a refused or failed request means for the person, as a message key and the server's words. */
function describeFailure(error: unknown): Omit<RunFailure, 'step'> {
  if (error instanceof WriteRefusedError) {
    if (error.status === 401) return { key: 'publish.run.err.session' }
    if (error.status === 403 && error.message.startsWith('permission')) return { key: 'publish.run.err.forbidden' }
    if (error.status === 409) return { key: 'publish.run.err.published' }
    return { key: 'publish.run.err.refused', detail: error.message }
  }
  if (error instanceof RegistryUnavailableError) return { key: 'publish.run.err.unavailable' }
  return { key: 'publish.run.err.unavailable' }
}

/** True unless the server says the caller may not publish (`scopes` without `publish`). */
const mayPublish = (identity: Identity | null) => !(identity && Array.isArray(identity.scopes) && !identity.scopes.includes('publish'))

/**
 * `live`: the server holds a cookie session, so the publish is sent for real with it and its anti-CSRF
 * token. Otherwise the publish is simulated in the browser, as before.
 */
function Wizard({ products, live, canPublish }: { products: ProductSummary[]; live: boolean; canPublish: boolean }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [step, setStep] = useState(0)
  const [tried, setTried] = useState<boolean[]>([false, false, false, false])
  const [issues, setIssues] = useState<Issue[]>([])
  const [run, setRun] = useState<RunState>({ status: 'idle' })
  const abort = useRef<AbortController | null>(null)
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  // Card of the chosen product: its versions are taken, its card fills the form.
  useEffect(() => {
    if (draft.mode !== 'existing' || !draft.product) return
    let active = true
    registry.getIndex(draft.product).then(
      (index) => active && setDraft((d) => (d.product === index.product ? { ...d, index, card: cardFromIndex(index) } : d)),
      () => active && setDraft((d) => ({ ...d, index: null })),
    )
    return () => {
      active = false
    }
  }, [draft.mode, draft.product])

  // sha256 of each new file, one at a time, in the browser.
  useEffect(() => {
    const pending = draft.files.find((f) => f.sha256 === null && !fileError(f, draft.files))
    if (!pending) return
    let active = true
    sha256(pending.file).then(
      (hash) => active && setDraft((d) => ({ ...d, files: d.files.map((f) => (f.id === pending.id ? { ...f, sha256: hash } : f)) })),
      () => active && setDraft((d) => ({ ...d, files: d.files.map((f) => (f.id === pending.id ? { ...f, sha256: 'skipped' } : f)) })),
    )
    return () => {
      active = false
    }
  }, [draft.files])

  useEffect(() => {
    let active = true
    versionIssues(draft.files).then((list) => active && setIssues(list))
    return () => {
      active = false
    }
  }, [draft.files])

  // Files dropped in the page are lost on reload: ask before leaving.
  useEffect(() => {
    if (draft.files.length === 0 || run.status === 'done') return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [draft.files.length, run.status])

  useEffect(() => () => abort.current?.abort(), [])

  const hashing = draft.files.some((f) => f.sha256 === null && !fileError(f, draft.files))
  const valid = [
    !productIssue(draft, products) && !versionIssue(draft),
    cardReady(draft),
    issues.length === 0 && !hashing && draft.files.some((f) => !fileError(f, draft.files)),
  ]
  const reachable = valid.findIndex((v) => !v) === -1 ? 3 : valid.findIndex((v) => !v)
  const plan = useMemo(
    () =>
      requestPlan(
        draft.product,
        draft.version,
        draft.files.filter((f) => !fileError(f, draft.files)),
        draft.latest,
      ),
    [draft.product, draft.version, draft.files, draft.latest],
  )

  function goNext() {
    setTried((tr) => tr.map((v, i) => (i === step ? true : v)))
    if (valid[step]) setStep(step + 1)
  }

  function publish() {
    abort.current = new AbortController()
    const signal = abort.current.signal
    const onProgress = (progress: Progress) => setRun({ status: 'running', progress })
    setRun({ status: 'running', progress: { step: 0, total: plan.length, percent: 0 } })
    if (!live) {
      simulatePublish(plan, onProgress, signal).then(
        () => setRun({ status: 'done', live: false }),
        () => setRun({ status: 'idle' }),
      )
      return
    }
    const input = {
      product: draft.product,
      version: draft.version,
      registryYaml: draft.cardMode === 'form' ? toYaml(draft.card) : (draft.cardFile?.text ?? ''),
      files: draft.files.filter((f) => !fileError(f, draft.files)),
      latest: draft.latest,
    }
    publishVersion(registry.uploads, input, onProgress, signal).then(
      () => setRun({ status: 'done', live: true }),
      (error: unknown) => {
        if (error instanceof PublishStepError) setRun({ status: 'failed', failure: { step: error.step, ...describeFailure(error.cause) } })
        else if (signal.aborted) setRun({ status: 'cancelled' })
        else setRun({ status: 'failed', failure: { step: 0, ...describeFailure(error) } })
      },
    )
  }

  function restart() {
    setDraft(emptyDraft)
    setTried([false, false, false, false])
    setRun({ status: 'idle' })
    setStep(0)
  }

  const steps = [t('publish.step.target'), t('publish.step.card'), t('publish.step.files'), t('publish.step.review')]
  return (
    <div className="space-y-6">
      <Stepper
        steps={steps}
        current={step}
        reachable={run.status === 'running' || run.status === 'done' ? step : reachable}
        onSelect={setStep}
      />

      {step === 0 && (
        <StepTarget
          draft={draft}
          products={products}
          showErrors={tried[0]}
          onMode={(mode) => update({ mode, product: '', index: null, card: emptyCard })}
          onProduct={(product) => update({ product, index: draft.mode === 'existing' ? draft.index : null })}
          onVersion={(version) => update({ version, latest: !looksLikePrerelease(version) })}
        />
      )}
      {step === 1 && <StepCard draft={draft} onChange={update} showErrors={tried[1]} />}
      {step === 2 && (
        <StepFiles
          files={draft.files}
          issues={issues}
          showErrors={tried[2]}
          onAdd={(files) => update({ files: [...draft.files, ...files.map(stage)] })}
          onRemove={(id) => update({ files: draft.files.filter((f) => f.id !== id) })}
        />
      )}
      {step === 3 && (
        <StepReview
          draft={draft}
          plan={plan}
          run={run}
          live={live}
          canPublish={canPublish}
          onLatest={(latest) => update({ latest })}
          onPublish={publish}
          onCancel={() => abort.current?.abort()}
          onRestart={restart}
        />
      )}

      {step < 3 && (
        <div className="flex justify-between gap-3">
          <Button onClick={() => setStep(step - 1)} disabled={step === 0} icon="arrowLeft">
            {t('publish.back')}
          </Button>
          <Button variant="solid" onClick={goNext} disabled={step === 2 && hashing}>
            {step === 2 && hashing ? t('publish.files.hashing') : t('publish.next')}
          </Button>
        </div>
      )}
      {step === 3 && run.status !== 'running' && run.status !== 'done' && (
        <Button onClick={() => setStep(2)} icon="arrowLeft">
          {t('publish.back')}
        </Button>
      )}
    </div>
  )
}

/**
 * `/publish`. With a cookie session (`auth.session`), the version is sent to the registry with the
 * session; otherwise the upload and the publish are simulated in the browser.
 */
export function PublishPage() {
  const { t } = useI18n()
  useDocumentTitle(t('publish.title'))
  const { state, retry } = useAsync(() => registry.listProducts(), [])
  const { identity } = useAuth()
  const location = useLocation()
  const live = usesCookieSession()
  const canPublish = live && identity !== null && mayPublish(identity)

  return (
    <TokenProvider>
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        <div>
          <h1 className="text-xl font-semibold">{t('publish.title')}</h1>
          <p className="mt-1 text-muted">{t('publish.intro')}</p>
        </div>
        {!live && (
          <Notice tone="info" title={t('publish.simulationTitle')}>
            {t('publish.simulationText')}
          </Notice>
        )}
        {live && !identity && (
          <Notice tone="warning" title={t('publish.live.signInTitle')}>
            <p>{t('publish.live.signInText')}</p>
            <LinkButton to={`${LOGIN_PATH}?next=${encodeURIComponent(currentReturnPath(location, ''))}`} size="sm" className="mt-2">
              {t('nav.login')}
            </LinkButton>
          </Notice>
        )}
        {live && identity && !mayPublish(identity) && <Notice tone="warning" title={t('publish.run.err.forbidden')} />}
        <Async state={state} retry={retry} fallback={<ListSkeleton rows={3} />}>
          {(products) => <Wizard products={products} live={live} canPublish={canPublish} />}
        </Async>
      </div>
    </TokenProvider>
  )
}
