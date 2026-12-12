import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '@/i18n'
import { Icon } from '../atoms/Icon'

interface FieldProps {
  id: string
  label: string
  /** How to use the field: shown on demand, from the info button next to the label. */
  hint?: string
  error?: string
  children: ReactNode
}

/** A label above a control. The hint opens from an info button; an error shows below the control. */
export function Field({ id, label, hint, error, children }: FieldProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const hintId = useId()
  const box = useRef<HTMLDivElement>(null)

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="space-y-1.5">
      <div ref={box} className="relative flex items-center gap-1">
        <label htmlFor={id} className="text-xs font-medium text-muted">
          {label}
        </label>
        {hint && (
          <>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls={hintId}
              aria-label={t('common.help', { label })}
              className={`grid size-5 place-items-center rounded-full ${open ? 'text-ink' : 'text-subtle hover:text-ink'}`}
            >
              <Icon name="info" size={14} />
            </button>
            {open && (
              <p
                id={hintId}
                role="note"
                className="absolute left-0 right-0 top-full z-10 mt-1 border border-line-strong bg-surface px-3 py-2 text-xs leading-relaxed text-muted shadow-md"
              >
                {hint}
              </p>
            )}
          </>
        )}
      </div>
      {children}
      {error && (
        <p id={`${id}-msg`} className="text-xs text-red-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export const inputClass =
  'h-9 w-full rounded border border-line-strong bg-surface px-3 text-sm outline-none placeholder:text-subtle focus:border-focus focus:ring-2 focus:ring-focus/30'
