import { NavLink } from 'react-router-dom'

interface Tab {
  to: string
  label: string
  end?: boolean
  count?: number
}

export function TabNav({ tabs, label }: { tabs: Tab[]; label: string }) {
  return (
    <nav className="flex gap-6 border-b border-line" aria-label={label}>
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) =>
            `-mb-px border-b-2 py-2.5 text-sm font-medium ${
              isActive ? 'border-secondary text-ink' : 'border-transparent text-muted hover:text-ink'
            }`
          }
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-xs text-subtle">{t.count}</span>}
        </NavLink>
      ))}
    </nav>
  )
}
