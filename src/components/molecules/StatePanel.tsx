import type { ReactNode } from 'react'

interface StatePanelProps {
  code?: string
  title: string
  description: string
  actions?: ReactNode
  details?: ReactNode
}

export function StatePanel({ code, title, description, actions, details }: StatePanelProps) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start px-4 py-20">
      {code && <div className="font-mono text-6xl font-semibold tracking-tight text-line-strong">{code}</div>}
      <h1 className="mt-4 text-2xl font-semibold">{title}</h1>
      <p className="mt-2 leading-relaxed text-muted">{description}</p>
      {details && <div className="mt-5 w-full">{details}</div>}
      {actions && <div className="mt-6 flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
