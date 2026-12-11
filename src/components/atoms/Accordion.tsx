import { useState, type ReactNode } from 'react'
import { Icon } from './Icon'

interface AccordionProps {
  header: ReactNode
  defaultOpen?: boolean
  onToggle?: (open: boolean) => void
  children: ReactNode
}

export function Accordion({ header, defaultOpen = false, onToggle, children }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen)

  function toggle() {
    setOpen(!open)
    onToggle?.(!open)
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2"
      >
        <span className="flex flex-1 flex-wrap items-center gap-2">{header}</span>
        <Icon name="chevronDown" className={`shrink-0 text-subtle transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="border-t border-line">{children}</div>}
    </div>
  )
}
