import { useState } from 'react'
import { isLabel, type SearchCriteria, type TriState } from '@/api/search'
import { useI18n } from '@/i18n'
import type { MessageKey } from '@/i18n/messages/en'
import { Button } from '../atoms/Button'
import { Select } from '../atoms/Select'
import { Field, inputClass } from '../molecules/Field'
import { Panel } from '../molecules/Panel'
import { TagInput } from '../molecules/TagInput'
import { TextFilter } from '../molecules/TextFilter'

interface CatalogFiltersProps {
  criteria: SearchCriteria
  onChange: (patch: Partial<SearchCriteria>) => void
  onReset?: () => void
}

function triOptions(t: (key: MessageKey) => string, base: 'catalog.deprecated' | 'catalog.prerelease') {
  return (['', 'false', 'true'] as const).map((value) => ({
    value,
    label: t(`${base}.${value || 'any'}` as MessageKey),
  }))
}

export function CatalogFilters({ criteria: c, onChange, onReset }: CatalogFiltersProps) {
  const { t } = useI18n()
  const [labelError, setLabelError] = useState<string>()

  return (
    <Panel
      title={t('catalog.filters')}
      action={
        onReset && (
          <Button size="sm" variant="ghost" onClick={onReset} className="-my-1 -mr-2 h-7">
            {t('catalog.reset')}
          </Button>
        )
      }
    >
      <div className="space-y-4 p-4">
        <Field id="f-keyword" label={t('catalog.keywords')} hint={t('catalog.keywordsHint')}>
          <TagInput
            id="f-keyword"
            values={c.keywords}
            onChange={(keywords) => onChange({ keywords })}
            placeholder={t('catalog.keywordPlaceholder')}
          />
        </Field>
        <Field id="f-label" label={t('catalog.labels')} hint={t('catalog.labelsHint')} error={labelError}>
          <TagInput
            id="f-label"
            mono
            values={c.labels}
            onChange={(labels) => onChange({ labels })}
            placeholder={t('catalog.labelPlaceholder')}
            validate={(v) => (isLabel(v) ? undefined : t('catalog.labelInvalid'))}
            onError={setLabelError}
          />
        </Field>
        <Field id="f-owner" label={t('catalog.owner')}>
          <TextFilter
            id="f-owner"
            value={c.owner}
            onCommit={(owner) => onChange({ owner })}
            placeholder={t('catalog.ownerPlaceholder')}
          />
        </Field>
        <Field id="f-license" label={t('catalog.license')}>
          <TextFilter
            id="f-license"
            value={c.license}
            onCommit={(license) => onChange({ license })}
            placeholder={t('catalog.licensePlaceholder')}
          />
        </Field>
        <Field id="f-since" label={t('catalog.updatedSince')}>
          <input
            id="f-since"
            type="date"
            value={c.updatedSince}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => onChange({ updatedSince: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field id="f-deprecated" label={t('catalog.deprecated')} hint={t('catalog.statusHint')}>
          <Select
            id="f-deprecated"
            className="w-full"
            value={c.deprecated}
            onChange={(e) => onChange({ deprecated: e.target.value as TriState })}
            options={triOptions(t, 'catalog.deprecated')}
          />
        </Field>
        <Field id="f-prerelease" label={t('catalog.prerelease')} hint={t('catalog.prereleaseHint')}>
          <Select
            id="f-prerelease"
            className="w-full"
            value={c.prerelease}
            onChange={(e) => onChange({ prerelease: e.target.value as TriState })}
            options={triOptions(t, 'catalog.prerelease')}
          />
        </Field>
      </div>
    </Panel>
  )
}
