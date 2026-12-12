import type { ReactNode } from 'react'

import { chipClass, type ChipVariant } from './chipClass'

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
