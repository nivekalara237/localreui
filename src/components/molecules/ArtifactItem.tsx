import { useState } from 'react'
import type { Artifact } from '@/api/types'
import { buildSteps } from '@/lib/commands'
import { useI18n } from '@/i18n'
import { AnchorButton, Button } from '../atoms/Button'
import { Chip } from '../atoms/Chip'
import { Icon } from '../atoms/Icon'
import { OsIcon } from '../atoms/OsIcon'
import { CodeBlock } from './CodeBlock'
import { CopyButton } from './CopyButton'

interface ArtifactItemProps {
  product: string
  artifact: Artifact
}

export function ArtifactItem({ product, artifact: a }: ArtifactItemProps) {
  const { t, formatSize, osLabel } = useI18n()
  const [open, setOpen] = useState(false)
  const panelId = `curl-${a.name}`

  return (
    <li>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <OsIcon os={a.os} size={20} className="shrink-0 text-muted" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-mono text-[13px] font-medium">{a.name}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-subtle">
            <span>{osLabel(a.os)}</span>
            {a.arch && <Chip mono>{a.arch}</Chip>}
            {a.format && <Chip>{a.format}</Chip>}
            {a.variant && <Chip>{a.variant}</Chip>}
            <span>{formatSize(a.size)}</span>
          </div>
        </div>
        <div className="hidden items-center gap-1 lg:flex">
          <span className="font-mono text-xs text-subtle">sha256:{a.sha256.slice(0, 12)}…</span>
          <CopyButton text={`sha256:${a.sha256}`} />
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            icon="terminal"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((v) => !v)}
          >
            CURL
            <Icon name="chevronDown" size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </Button>
          <AnchorButton size="sm" variant="solid" icon="download" href={a.url} download>
            {t('common.download')}
          </AnchorButton>
        </div>
      </div>
      {open && (
        <div id={panelId} className="space-y-4 border-t border-line bg-canvas px-4 py-4">
          {buildSteps(product, a).map((step, i) => (
            <div key={step.title}>
              <div className="mb-1.5 flex items-center gap-2 text-xs font-medium">
                <span className="grid size-5 place-items-center border border-tertiary text-[11px]">{i + 1}</span>
                {t(step.title)}
              </div>
              <CodeBlock code={step.code} />
            </div>
          ))}
        </div>
      )}
    </li>
  )
}
