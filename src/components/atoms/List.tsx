import type { ReactNode } from 'react'

interface ListProps {
  children: ReactNode
  divided?: boolean
  className?: string
}

export function List({ children, divided = false, className = '' }: ListProps) {
  return <ul className={`${divided ? 'divide-y divide-line' : ''} ${className}`}>{children}</ul>
}

export function ListItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <li className={className}>{children}</li>
}
