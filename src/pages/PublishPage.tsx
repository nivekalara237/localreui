import { useEffect, useMemo, useRef, useState } from 'react'
import { registry } from '@/api/client'
import { useAsync } from '@/hooks/useAsync'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useI18n } from '@/i18n'
import { cardReady, emptyDraft, productIssue, versionIssue, type Draft } from '@/publish/draft'
import { fileError, stage, versionIssues, type Issue } from '@/publish/files'
import { sha256 } from '@/publish/hash'
import { looksLikePrerelease } from '@/publish/names'
import { cardFromIndex, emptyCard } from '@/publish/registryYaml'
import { requestPlan, simulatePublish } from '@/publish/simulation'
import { TokenProvider } from '@/publish/token'
import { Button } from '@/components/atoms/Button'
import { Notice } from '@/components/molecules/Notice'
import { Stepper } from '@/components/molecules/Stepper'
import { Async } from '@/components/organisms/Async'
import { ListSkeleton } from '@/components/organisms/Loading'
import { StepCard } from '@/components/publish/StepCard'
import { StepFiles } from '@/components/publish/StepFiles'
import { StepReview, type RunState } from '@/components/publish/StepReview'
import { StepTarget } from '@/components/publish/StepTarget'
import type { ProductSummary } from '@/api/types'

function Wizard({ products }: { products: ProductSummary[] }) {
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
    setRun({ status: 'running', progress: { step: 0, total: plan.length, percent: 0 } })
    simulatePublish(plan, (progress) => setRun({ status: 'running', progress }), abort.current.signal).then(
      () => setRun({ status: 'done' }),
      () => setRun({ status: 'idle' }),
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
      <Stepper steps={steps} current={step} reachable={run.status === 'idle' ? reachable : step} onSelect={setStep} />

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
      {step === 3 && run.status === 'idle' && (
        <Button onClick={() => setStep(2)} icon="arrowLeft">
          {t('publish.back')}
        </Button>
      )}
    </div>
  )
}

/** `/publish`: interface only, the upload and the publish are simulated in the browser. */
export function PublishPage() {
  const { t } = useI18n()
  useDocumentTitle(t('publish.title'))
  const { state, retry } = useAsync(() => registry.listProducts(), [])

  return (
    <TokenProvider>
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        <div>
          <h1 className="text-xl font-semibold">{t('publish.title')}</h1>
          <p className="mt-1 text-muted">{t('publish.intro')}</p>
        </div>
        <Notice tone="info" title={t('publish.simulationTitle')}>
          {t('publish.simulationText')}
        </Notice>
        <Async state={state} retry={retry} fallback={<ListSkeleton rows={3} />}>
          {(products) => <Wizard products={products} />}
        </Async>
      </div>
    </TokenProvider>
  )
}
