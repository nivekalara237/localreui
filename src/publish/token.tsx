import { useMemo, useState, type ReactNode } from 'react'
import { TokenContext } from './tokenContext'

/** Holds the upload token for the publish page only. */
export function TokenProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const value = useMemo(() => ({ token, setToken }), [token])
  return <TokenContext.Provider value={value}>{children}</TokenContext.Provider>
}
