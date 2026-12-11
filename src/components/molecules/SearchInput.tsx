import type { InputHTMLAttributes } from 'react'
import { Icon } from '../atoms/Icon'

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function SearchInput({ value, onChange, className = '', ...rest }: SearchInputProps) {
  return (
    <div className={`relative ${className}`}>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full rounded border border-line-strong bg-surface pl-9 pr-3 text-sm outline-none placeholder:text-subtle focus:border-secondary focus:ring-2 focus:ring-secondary/30"
        {...rest}
      />
    </div>
  )
}
