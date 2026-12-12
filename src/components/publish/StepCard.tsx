import { isLabel } from '@/api/search'
import { useI18n, type MessageKey } from '@/i18n'
import { cardFileIssue, type Draft } from '@/publish/draft'
import { LIMITS, toYaml, validateCard, type CardForm } from '@/publish/registryYaml'
import { Button } from '../atoms/Button'
import { CodeBlock } from '../molecules/CodeBlock'
import { DropZone } from '../molecules/DropZone'
import { Field, inputClass } from '../molecules/Field'
import { Notice } from '../molecules/Notice'
import { Panel } from '../molecules/Panel'
import { TagInput } from '../molecules/TagInput'

interface StepCardProps {
  draft: Draft
  onChange: (patch: Partial<Draft>) => void
  showErrors: boolean
}

type Row = { [k: string]: string }

/** A list of rows of text fields (owners, links), with add and remove. */
function Rows<T extends Row>({
  id,
  rows,
  fields,
  onChange,
  addLabel,
  error,
}: {
  id: string
  rows: T[]
  fields: { key: keyof T & string; label: string; placeholder?: string; type?: string }[]
  onChange: (rows: T[]) => void
  addLabel: string
  error: (i: number, key: string) => string | undefined
}) {
  const { t } = useI18n()
  const blank = Object.fromEntries(fields.map((f) => [f.key, ''])) as T
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap items-start gap-2">
          {fields.map((f) => {
            const message = error(i, f.key)
            return (
              <div key={f.key} className="min-w-40 flex-1">
                <input
                  id={`${id}-${i}-${f.key}`}
                  type={f.type ?? 'text'}
                  aria-label={`${f.label} ${i + 1}`}
                  aria-invalid={Boolean(message)}
                  placeholder={f.placeholder ?? f.label}
                  value={row[f.key]}
                  onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, [f.key]: e.target.value } : r)))}
                  className={`${inputClass} ${message ? 'border-red-ink' : ''}`}
                />
                {message && <p className="mt-1 text-xs text-red-ink">{message}</p>}
              </div>
            )
          })}
          <Button
            variant="ghost"
            iconOnly
            icon="close"
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
            aria-label={t('publish.card.removeRow', { n: i + 1 })}
          />
        </div>
      ))}
      <Button size="sm" onClick={() => onChange([...rows, blank])}>
        {addLabel}
      </Button>
    </div>
  )
}

function CardFormView({ card, onCard, showErrors }: { card: CardForm; onCard: (patch: Partial<CardForm>) => void; showErrors: boolean }) {
  const { t } = useI18n()
  const errors = validateCard(card)
  const err = (key: string) => {
    const e = errors[key]
    // Rows show their errors at once: an empty row is an obvious slip; other fields once the user tried to go on.
    return e && (showErrors || key.includes('.')) ? t(e.key as MessageKey, e.vars) : undefined
  }
  const counter = (value: string, max: number) => `${value.length} / ${max}`

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-name" label={t('publish.card.displayName')} hint={t('publish.card.displayNameHint')} error={err('displayName')}>
          <input id="c-name" value={card.displayName} onChange={(e) => onCard({ displayName: e.target.value })} className={inputClass} />
        </Field>
        <Field id="c-license" label={t('product.license')} hint={t('publish.card.licenseHint')}>
          <input
            id="c-license"
            value={card.license}
            placeholder="Apache-2.0"
            onChange={(e) => onCard({ license: e.target.value })}
            className={inputClass}
          />
        </Field>
      </div>
      <Field id="c-desc" label={t('publish.card.description')} error={err('description')}>
        <textarea
          id="c-desc"
          rows={2}
          value={card.description}
          onChange={(e) => onCard({ description: e.target.value })}
          className={`${inputClass} h-auto py-2`}
        />
        <span className="block text-right text-xs text-subtle">{counter(card.description, LIMITS.description)}</span>
      </Field>
      <div>
        <div className="mb-1.5 text-xs font-medium text-muted">{t('product.owners')}</div>
        <Rows
          id="c-owner"
          rows={card.owners}
          fields={[
            { key: 'name', label: t('publish.card.ownerName') },
            { key: 'email', label: t('publish.card.ownerEmail'), type: 'email' },
          ]}
          onChange={(owners) => onCard({ owners })}
          addLabel={t('publish.card.addOwner')}
          error={(i, key) => err(`owners.${i}.${key}`)}
        />
      </div>
      <div>
        <div className="mb-1.5 text-xs font-medium text-muted">{t('product.links')}</div>
        <Rows
          id="c-link"
          rows={card.links}
          fields={[
            { key: 'name', label: t('publish.card.linkName'), placeholder: 'source' },
            { key: 'url', label: t('publish.card.linkUrl'), placeholder: 'https://git.corp.example/…', type: 'url' },
          ]}
          onChange={(links) => onCard({ links })}
          addLabel={t('publish.card.addLink')}
          error={(i, key) => err(`links.${i}.${key}`)}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-keywords" label={t('product.keywords')} hint={t('publish.card.keywordsHint')} error={err('keywords')}>
          <TagInput
            id="c-keywords"
            values={card.keywords}
            onChange={(keywords) => onCard({ keywords })}
            placeholder={t('catalog.keywordPlaceholder')}
          />
        </Field>
        <Field id="c-labels" label={t('product.labels')} hint={t('publish.card.labelsHint')} error={err('labels')}>
          <TagInput
            id="c-labels"
            mono
            values={card.labels}
            onChange={(labels) => onCard({ labels })}
            placeholder={t('catalog.labelPlaceholder')}
            validate={(v) => (isLabel(v) ? undefined : t('catalog.labelInvalid'))}
          />
        </Field>
      </div>
      <Field id="c-install" label={t('product.install')} hint={t('publish.card.installHint')} error={err('install')}>
        <textarea
          id="c-install"
          rows={5}
          spellCheck={false}
          value={card.install}
          onChange={(e) => onCard({ install: e.target.value })}
          placeholder={'curl -fsSLO https://…\n# ou : file:INSTALL.md'}
          className={`${inputClass} h-auto py-2 font-mono text-[12.5px]`}
        />
      </Field>
      <fieldset className="space-y-2">
        <label className="flex items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-ink"
            checked={card.deprecated}
            onChange={(e) => onCard({ deprecated: e.target.checked })}
          />
          {t('publish.card.deprecated')}
        </label>
        {card.deprecated && (
          <input
            aria-label={t('publish.card.deprecatedMessage')}
            placeholder={t('publish.card.deprecatedMessage')}
            value={card.deprecatedMessage}
            onChange={(e) => onCard({ deprecatedMessage: e.target.value })}
            className={inputClass}
          />
        )}
      </fieldset>
    </div>
  )
}

export function StepCard({ draft: d, onChange, showErrors }: StepCardProps) {
  const { t, formatSize } = useI18n()
  const fileIssue = d.cardMode === 'file' && (showErrors || d.cardFile) ? cardFileIssue(d) : null

  return (
    <Panel title={t('publish.step.card')}>
      <div className="space-y-5 p-5">
        <p className="text-sm text-muted">{t('publish.card.intro')}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('publish.card.source')}>
          {(['form', 'file'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={d.cardMode === mode}
              onClick={() => onChange({ cardMode: mode })}
              className={`h-8 border px-3 text-[13px] font-medium ${d.cardMode === mode ? 'border-ink bg-ink text-canvas' : 'border-line-strong hover:border-ink'}`}
            >
              {t(`publish.card.mode.${mode}` as MessageKey)}
            </button>
          ))}
        </div>

        {d.cardMode === 'form' ? (
          <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
            <CardFormView card={d.card} onCard={(patch) => onChange({ card: { ...d.card, ...patch } })} showErrors={showErrors} />
            <div className="xl:sticky xl:top-4 xl:self-start">
              <div className="mb-1.5 text-xs font-medium text-muted">{t('publish.card.preview')}</div>
              <CodeBlock code={toYaml(d.card)} title="registry.yaml" />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <DropZone
              accept=".yaml,.yml"
              title={t('publish.card.drop')}
              hint={t('publish.card.dropHint')}
              browseLabel={t('publish.files.browse')}
              onFiles={async ([file]) => onChange({ cardFile: { name: file.name, size: file.size, text: await file.text() } })}
            />
            {fileIssue && <Notice tone="warning" title={t(fileIssue.key as MessageKey, fileIssue.vars)} />}
            {d.cardFile && (
              <div>
                <div className="mb-1.5 text-xs text-subtle">
                  {t('publish.card.fileSelected', { name: d.cardFile.name, size: formatSize(d.cardFile.size) })}
                </div>
                <CodeBlock code={d.cardFile.text.slice(0, 20000)} title="registry.yaml" />
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}
