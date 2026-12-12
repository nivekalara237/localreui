import { useState } from 'react'
import { useI18n } from '@/i18n'
import { useUploadToken } from '@/publish/tokenContext'
import { Button } from '../atoms/Button'
import { Icon } from '../atoms/Icon'
import { Field, inputClass } from '../molecules/Field'
import { Panel } from '../molecules/Panel'

/** The upload token, typed for this session only. It is never shown back, stored or put in a URL. */
export function TokenPanel() {
  const { t } = useI18n()
  const { token, setToken } = useUploadToken()
  const [draft, setDraft] = useState('')

  if (token)
    return (
      <Panel title={t('publish.token.title')}>
        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
          <Icon name="check" className="text-green-ink" />
          <span className="flex-1 text-sm">{t('publish.token.ready')}</span>
          <Button size="sm" variant="ghost" onClick={() => setToken(null)}>
            {t('publish.token.forget')}
          </Button>
        </div>
      </Panel>
    )

  return (
    <Panel title={t('publish.token.title')}>
      <form
        className="space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.trim()) setToken(draft.trim())
          setDraft('')
        }}
      >
        <Field id="upload-token" label={t('publish.token.label')} hint={t('publish.token.hint')}>
          <div className="flex gap-2">
            <input
              id="upload-token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className={`${inputClass} font-mono`}
            />
            <Button type="submit" variant="solid" disabled={!draft.trim()}>
              {t('publish.token.use')}
            </Button>
          </div>
        </Field>
      </form>
    </Panel>
  )
}
