import { useI18n, type MessageKey } from '@/i18n'
import { fileError, partsCount, sendMode, type Issue, type StagedFile } from '@/publish/files'
import { Button } from '../atoms/Button'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'
import { CopyButton } from '../molecules/CopyButton'
import { DropZone } from '../molecules/DropZone'
import { Notice } from '../molecules/Notice'
import { Panel } from '../molecules/Panel'

interface StepFilesProps {
  files: StagedFile[]
  issues: Issue[]
  onAdd: (files: File[]) => void
  onRemove: (id: string) => void
  showErrors: boolean
}

function Sha({ value }: { value: StagedFile['sha256'] }) {
  const { t } = useI18n()
  if (value === null) return <span className="text-subtle">{t('publish.files.hashing')}</span>
  if (value === 'skipped')
    return (
      <span className="text-subtle" title={t('publish.files.hashSkippedHint')}>
        {t('publish.files.hashSkipped')}
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1">
      <span className="font-mono" title={value}>
        sha256:{value.slice(0, 12)}…
      </span>
      <CopyButton text={value} />
    </span>
  )
}

export function StepFiles({ files, issues, onAdd, onRemove, showErrors }: StepFilesProps) {
  const { t, formatSize, formatBytes } = useI18n()
  const valid = files.filter((f) => !fileError(f, files))
  const total = valid.reduce((sum, f) => sum + f.file.size, 0)

  return (
    <Panel title={t('publish.step.files')}>
      <div className="space-y-4 p-5">
        <DropZone
          multiple
          onFiles={onAdd}
          title={t('publish.files.drop')}
          hint={t('publish.files.dropHint')}
          browseLabel={t('publish.files.browse')}
        />

        {files.length > 0 && (
          <div className="border border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-4 py-2 text-xs text-subtle">
              <span>{t('publish.files.count', { count: valid.length })}</span>
              <span title={formatBytes(total)}>{formatSize(total)}</span>
            </div>
            <ul className="divide-y divide-line">
              {files.map((f) => {
                const error = fileError(f, files)
                const parts = sendMode(f.file.size) === 'parts'
                return (
                  <li key={f.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${error ? 'bg-red-bg/40' : ''}`}>
                    <Icon name="file" size={18} className="shrink-0 text-muted" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono text-[13px] font-medium">{f.file.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
                        <Chip>{t(`publish.role.${f.role}` as MessageKey)}</Chip>
                        <span title={formatBytes(f.file.size)}>{formatSize(f.file.size)}</span>
                        {!error && (
                          <span>{parts ? t('publish.files.parts', { parts: partsCount(f.file.size) }) : t('publish.files.simple')}</span>
                        )}
                        {!error && <Sha value={f.sha256} />}
                      </div>
                      {error && <p className="mt-1 text-xs text-red-ink">{t(error.key as MessageKey, error.vars)}</p>}
                    </div>
                    <Button
                      variant="ghost"
                      iconOnly
                      icon="close"
                      onClick={() => onRemove(f.id)}
                      aria-label={t('publish.files.remove', { name: f.file.name })}
                    />
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {(showErrors || files.length > 0) &&
          issues.map((issue) => (
            <Notice key={issue.key + JSON.stringify(issue.vars)} tone="warning" title={t(issue.key as MessageKey, issue.vars)} />
          ))}
      </div>
    </Panel>
  )
}
