import type { ReactNode } from 'react'
import { Icon, type IconName } from '../atoms/Icon'

type Tone = 'warning' | 'security' | 'info'

const tones: Record<Tone, { box: string; icon: IconName }> = {
  warning: { box: 'border-line-strong bg-gray-bg text-gray-ink', icon: 'info' },
  security: { box: 'border-red-ink/30 bg-red-bg text-red-ink', icon: 'shield' },
  info: { box: 'border-blue-ink/30 bg-blue-bg text-blue-ink', icon: 'info' },
}

/** A visible banner: pre-release, deprecated or security version. */
export function Notice({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  const { box, icon } = tones[tone]
  return (
    <div role="note" className={`flex gap-3 border px-4 py-3 ${box}`}>
      <Icon name={icon} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 text-sm">
        <div className="font-semibold">{title}</div>
        {children && <div className="mt-0.5">{children}</div>}
      </div>
    </div>
  )
}
