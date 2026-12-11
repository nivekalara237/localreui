import { useEffect, useState, type InputHTMLAttributes } from 'react'
import { inputClass } from './Field'

interface TextFilterProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string
  /** Called on Enter or when the field loses focus, not on every key. */
  onCommit: (value: string) => void
}

/** A text input whose value is applied once typed, so each key does not start a request. */
export function TextFilter({ value, onCommit, className = '', ...rest }: TextFilterProps) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])

  const commit = () => {
    if (draft.trim() !== value) onCommit(draft.trim())
  }

  return (
    <input
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') setDraft(value)
      }}
      className={`${inputClass} ${className}`}
      {...rest}
    />
  )
}
