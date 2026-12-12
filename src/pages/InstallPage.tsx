import { useSearchParams } from 'react-router-dom'
import { registry } from '@/api/client'
import { RegistryUnavailableError } from '@/api/errors'
import type { Artifact, ProductIndex } from '@/api/types'
import { resolveUrl } from '@/config'
import { useAsync } from '@/hooks/useAsync'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useI18n } from '@/i18n'
import { isMarkdownFile, MAX_INLINE_BYTES, parseInstall } from '@/lib/install'
import { useProduct } from '@/layouts/useProduct'
import { AnchorButton } from '@/components/atoms/Button'
import { Select } from '@/components/atoms/Select'
import { CodeBlock } from '@/components/molecules/CodeBlock'
import { EmptyState } from '@/components/molecules/EmptyState'
import { MarkdownViewer } from '@/components/molecules/MarkdownViewer'
import { Panel } from '@/components/molecules/Panel'
import { ErrorState } from '@/components/organisms/ErrorState'
import { ListSkeleton } from '@/components/organisms/Loading'
import { ReleaseWarnings } from '@/components/organisms/ReleaseWarnings'

/** Shows text as Markdown or as a block to copy; never runs it nor reads it as HTML. */
function Content({ text, markdown }: { text: string; markdown: boolean }) {
  return markdown ? <MarkdownViewer source={text} /> : <CodeBlock code={text} auto />
}

type FileResult =
  | { status: 'missing'; version: string }
  | { status: 'too-large'; version: string; artifact: Artifact }
  | { status: 'unreadable'; version: string; artifact: Artifact }
  | { status: 'ok'; version: string; artifact: Artifact; text: string }

/** Finds the file among the artifacts of the chosen version, then reads it through its download URL. */
async function loadFile(index: ProductIndex, name: string, version: string): Promise<FileResult> {
  const release = await registry.getRelease(index.product, version)
  const artifact = release.artifacts.find((a) => a.name === name)
  if (!artifact) return { status: 'missing', version: release.version }
  if (artifact.size > MAX_INLINE_BYTES) return { status: 'too-large', version: release.version, artifact }
  try {
    return { status: 'ok', version: release.version, artifact, text: await registry.getText(artifact.url) }
  } catch (error) {
    // No answer at all: the file lives elsewhere (downloads redirected to object storage) and the
    // browser may not read it from this page. A link still downloads it.
    if (error instanceof RegistryUnavailableError && error.status === undefined)
      return { status: 'unreadable', version: release.version, artifact }
    throw error
  }
}

function InstallFile({ index, name, version }: { index: ProductIndex; name: string; version: string }) {
  const { t, formatSize } = useI18n()
  const { state, retry } = useAsync(() => loadFile(index, name, version), [index.product, name, version])

  if (state.status === 'loading')
    return (
      <div className="p-4">
        <ListSkeleton rows={3} />
      </div>
    )
  if (state.status === 'error')
    return <ErrorState error={state.error} onRetry={retry} notFound={t('error.notFound.version', { version })} />

  const result = state.data
  if (result.status === 'missing')
    return (
      <EmptyState
        icon="file"
        title={t('install.fileMissing', { name })}
        description={t('install.fileMissingHint', { version: result.version })}
      />
    )

  const download = (
    <AnchorButton size="sm" icon="download" href={resolveUrl(result.artifact.url)} download>
      {t('common.download')}
    </AnchorButton>
  )
  if (result.status === 'too-large')
    return <EmptyState icon="file" title={t('install.fileTooLarge', { name, size: formatSize(result.artifact.size) })} action={download} />
  if (result.status === 'unreadable')
    return (
      <EmptyState
        icon="file"
        title={t('install.fileUnreadable', { name })}
        description={t('install.fileUnreadableHint')}
        action={download}
      />
    )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 text-xs text-subtle">
        <span>{t('install.fromFile', { name, version: result.version })}</span>
        {download}
      </div>
      <div className="p-5">
        <Content text={result.text} markdown={isMarkdownFile(name)} />
      </div>
    </>
  )
}

export function InstallPage() {
  const { t } = useI18n()
  const index = useProduct()
  useDocumentTitle(`${index.displayName} · ${t('product.install')}`)
  const [params, setParams] = useSearchParams()
  // The latest version by default, as the publisher designated it; with none, the user picks one.
  const version = params.get('v') ?? index.latest ?? ''
  const selected = index.versions.find((v) => v.version === version)
  const source = parseInstall(index.install)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="install-version" className="text-sm text-muted">
          {t('common.version')}
        </label>
        <Select
          id="install-version"
          value={version}
          onChange={(e) => setParams({ v: e.target.value })}
          options={[
            ...(version ? [] : [{ value: '', label: t('product.chooseVersion') }]),
            ...index.versions.map((v) => ({
              value: v.version,
              label: v.version === index.latest ? `${v.version} (${t('common.latest')})` : v.version,
            })),
          ]}
          className="font-mono"
        />
      </div>
      {selected && <ReleaseWarnings release={selected} index={index} security={false} />}
      <Panel title={t('product.install')}>
        {source.kind === 'empty' && <EmptyState icon="file" title={t('install.empty')} description={t('install.emptyHint')} />}
        {source.kind === 'file' &&
          (version ? (
            <InstallFile key={version} index={index} name={source.name} version={version} />
          ) : (
            <EmptyState icon="file" title={t('product.noLatest')} description={t('product.noLatestHint')} />
          ))}
        {(source.kind === 'markdown' || source.kind === 'text') && (
          <>
            <p className="border-b border-line px-4 py-2 text-xs text-subtle">{t('install.shared')}</p>
            <div className="p-5">
              <Content text={source.text} markdown={source.kind === 'markdown'} />
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
