import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/context'
import { currentReturnPath } from '@/auth/paths'
import { useI18n } from '@/i18n'
import { Icon } from '../atoms/Icon'

export const PROFILE_PATH = '/profile'

const itemClass =
  'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink outline-none hover:bg-surface-2 focus-visible:bg-surface-2'

/**
 * The signed-in person in the header: their name opens a menu (WAI-ARIA menu button) with the
 * profile and the logout. Arrow keys move between the items, Escape closes and gives the focus back.
 */
export function UserMenu() {
  const { t } = useI18n()
  const { identity, logout } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const ids = useId()
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const items = useRef<(HTMLElement | null)[]>([])

  // Closes on a click outside, and when the page changes.
  useEffect(() => {
    if (!open) return
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [open])
  useEffect(() => setOpen(false), [location.pathname])
  useEffect(() => {
    if (open) items.current[0]?.focus()
  }, [open])

  if (!identity) return null

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  function onMenuKey(event: KeyboardEvent) {
    const list = items.current.filter((item): item is HTMLElement => item !== null)
    const index = list.indexOf(document.activeElement as HTMLElement)
    const target = {
      ArrowDown: (index + 1) % list.length,
      ArrowUp: (index - 1 + list.length) % list.length,
      Home: 0,
      End: list.length - 1,
    }[event.key]
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') setOpen(false)
    else if (target !== undefined) {
      event.preventDefault()
      list[target]?.focus()
    }
  }

  return (
    <div ref={root} className="relative mr-3 border-r border-line pr-3">
      <button
        ref={button}
        type="button"
        id={`${ids}-button`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${ids}-menu`}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className="flex h-8 max-w-[12rem] items-center gap-1.5 rounded px-2 text-[13px] text-muted hover:bg-surface-2 hover:text-ink aria-expanded:bg-surface-2 aria-expanded:text-ink"
      >
        <Icon name="user" size={16} className="shrink-0" />
        <span className="truncate">{identity.name}</span>
        <Icon name="chevronDown" size={14} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          id={`${ids}-menu`}
          role="menu"
          aria-labelledby={`${ids}-button`}
          onKeyDown={onMenuKey}
          className="absolute right-3 top-full z-40 mt-2 w-60 border border-line bg-surface py-1 shadow-lg"
        >
          <div className="border-b border-line px-3 pb-2 pt-1.5" role="presentation">
            <div className="truncate text-sm font-medium text-ink">{identity.name}</div>
            {identity.email && <div className="truncate text-xs text-subtle">{identity.email}</div>}
          </div>
          <div className="py-1" role="presentation">
            <Link
              ref={(element) => {
                items.current[0] = element
              }}
              role="menuitem"
              tabIndex={-1}
              to={PROFILE_PATH}
              onClick={() => setOpen(false)}
              className={itemClass}
            >
              <Icon name="user" size={16} className="text-muted" />
              {t('profile.menu')}
            </Link>
            <button
              ref={(element) => {
                items.current[1] = element
              }}
              role="menuitem"
              tabIndex={-1}
              type="button"
              onClick={() => {
                setOpen(false)
                void logout(currentReturnPath(location, ''))
              }}
              className={itemClass}
            >
              <Icon name="logout" size={16} className="text-muted" />
              {t('auth.logout')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
