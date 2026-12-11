import type { InputHTMLAttributes } from 'react'

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  count?: number
}

export function Checkbox({ label, count, disabled, ...rest }: CheckboxProps) {
  return (
    <label className={`flex items-center gap-2.5 text-sm ${disabled ? 'cursor-not-allowed text-subtle' : 'cursor-pointer'}`}>
      <input type="checkbox" disabled={disabled} className="size-4 accent-ink" {...rest} />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-subtle">{count}</span>}
    </label>
  )
}
