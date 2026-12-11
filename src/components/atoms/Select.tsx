import type { SelectHTMLAttributes } from 'react'

interface Option {
  value: string
  label: string
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: Option[]
}

export function Select({ options, className = '', ...rest }: SelectProps) {
  return (
    <select
      className={`h-9 rounded border border-line-strong bg-surface px-3 text-sm outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/30 ${className}`}
      {...rest}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
