import { useState } from 'react'

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  function toggle() {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    try {
      localStorage.setItem('lr-theme', next ? 'dark' : 'light')
    } catch {
      /* stockage indisponible */
    }
    setDark(next)
  }

  return { dark, toggle }
}
