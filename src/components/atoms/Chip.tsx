import type { ReactNode } from 'react'

export type ChipVariant = 'outline' | 'solid'

export function chipClass(variant: ChipVariant = 'outline', mono = false) {
  const tone = variant === 'solid' ? 'border-ink bg-ink text-canvas' : 'border-ink text-ink'
  return `inline-flex h-5 items-center gap-1.5 border px-1.5 text-[11px] font-medium leading-none ${mono ? 'font-mono' : ''} ${tone}`
}

interface ChipProps {
  variant?: ChipVariant
  mono?: boolean
  icon?: ReactNode
  children: ReactNode
}

export function Chip({ variant, mono, icon, children }: ChipProps) {
  return (
    <span className={chipClass(variant, mono)}>
      {icon}
      {children}
    </span>
  )
}
