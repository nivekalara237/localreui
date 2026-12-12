import { useState } from 'react'
import { useI18n } from '@/i18n'
import { chipClass } from '../atoms/chipClass'
import { Icon } from '../atoms/Icon'
import { inputClass } from './Field'

interface TagInputProps {
  id: string
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  /** Returns an error message for an invalid value, or nothing. */
  validate?: (value: string) => string | undefined
  onError?: (message: string | undefined) => void
  mono?: boolean
}

/** A list of values: Enter adds the typed value, each chip removes its own. */
export function TagInput({ id, values, onChange, placeholder, validate, onError, mono }: TagInputProps) {
  const { t } = useI18n()
  const [draft, setDraft] = useState('')

  function add() {
    const value = draft.trim()
    if (!value) return
    const error = validate?.(value)
    onError?.(error)
    if (error) return
    if (!values.includes(value)) onChange([...values, value])
    setDraft('')
  }

  return (
    <div className="space-y-2">
      <input
        id={id}
        type="text"
        value={draft}
        placeholder={placeholder}
        aria-describedby={`${id}-msg`}
        onChange={(e) => {
          setDraft(e.target.value)
          onError?.(undefined)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add()
          }
        }}
        className={`${inputClass} ${mono ? 'font-mono' : ''}`}
      />
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {values.map((v) => (
            <li key={v}>
              <button
                type="button"
                onClick={() => onChange(values.filter((x) => x !== v))}
                className={`${chipClass('solid', mono)} hover:opacity-80`}
                aria-label={t('catalog.remove', { value: v })}
              >
                {v}
                <Icon name="close" size={10} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
