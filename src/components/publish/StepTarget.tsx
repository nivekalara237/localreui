import type { ProductSummary } from '@/api/types'
import { useI18n, type MessageKey } from '@/i18n'
import { productIssue, versionIssue, type Draft } from '@/publish/draft'
import { looksLikePrerelease } from '@/publish/names'
import { Select } from '../atoms/Select'
import { Field, inputClass } from '../molecules/Field'
import { Notice } from '../molecules/Notice'
import { Panel } from '../molecules/Panel'

interface StepTargetProps {
  draft: Draft
  products: ProductSummary[]
  onMode: (mode: Draft['mode']) => void
  onProduct: (product: string) => void
  onVersion: (version: string) => void
  /** Errors show once the user tried to go on, not while typing. */
  showErrors: boolean
}

export function StepTarget({ draft: d, products, onMode, onProduct, onVersion, showErrors }: StepTargetProps) {
  const { t } = useI18n()
  const err = (issue: { key: string; vars?: Record<string, string | number> } | null) =>
    issue ? t(issue.key as MessageKey, issue.vars) : undefined
  const product = showErrors || d.product ? productIssue(d, products) : null
  const version = showErrors || d.version ? versionIssue(d) : null

  return (
    <Panel title={t('publish.step.target')}>
      <div className="space-y-5 p-5">
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-muted">{t('publish.target.which')}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(['existing', 'new'] as const).map((mode) => (
              <label
                key={mode}
                className={`flex cursor-pointer gap-3 border p-3 ${d.mode === mode ? 'border-ink' : 'border-line-strong hover:border-ink'}`}
              >
                <input type="radio" name="mode" checked={d.mode === mode} onChange={() => onMode(mode)} className="mt-0.5 accent-ink" />
                <span>
                  <span className="block font-medium">{t(`publish.target.${mode}` as MessageKey)}</span>
                  <span className="block text-xs text-subtle">{t(`publish.target.${mode}Hint` as MessageKey)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {d.mode === 'existing' ? (
          <Field id="p-product" label={t('publish.target.product')} error={err(product)}>
            <Select
              id="p-product"
              className="w-full"
              value={d.product}
              onChange={(e) => onProduct(e.target.value)}
              options={[
                { value: '', label: t('publish.target.pickPlaceholder') },
                ...products.map((p) => ({ value: p.product, label: `${p.displayName} — ${p.product}` })),
              ]}
            />
          </Field>
        ) : (
          <Field id="p-product" label={t('publish.target.productName')} hint={t('publish.target.nameHint')} error={err(product)}>
            <input
              id="p-product"
              value={d.product}
              onChange={(e) => onProduct(e.target.value.trim())}
              placeholder="billing-agent"
              className={`${inputClass} font-mono`}
            />
          </Field>
        )}

        <Field id="p-version" label={t('common.version')} hint={t('publish.target.versionHint')} error={err(version)}>
          <input
            id="p-version"
            value={d.version}
            onChange={(e) => onVersion(e.target.value.trim())}
            placeholder="v1.4.2"
            className={`${inputClass} font-mono`}
          />
        </Field>

        {d.index && d.index.versions.length > 0 && (
          <p className="text-xs text-subtle">
            {t('publish.target.lastVersions', {
              versions: d.index.versions
                .slice(0, 5)
                .map((v) => v.version)
                .join(', '),
            })}
          </p>
        )}
        {looksLikePrerelease(d.version) && !version && (
          <Notice tone="info" title={t('publish.target.prereleaseTitle')}>
            {t('publish.target.prereleaseText')}
          </Notice>
        )}
      </div>
    </Panel>
  )
}
