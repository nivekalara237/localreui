import { createContext, useContext } from 'react'

/**
 * The upload token lives in React state only (rule 7): never in the URL, the browser storage
 * or a log. Reloading the page or leaving /publish forgets it.
 */
export interface TokenState {
  token: string | null
  setToken: (token: string | null) => void
}

export const TokenContext = createContext<TokenState | null>(null)

export function useUploadToken() {
  const value = useContext(TokenContext)
  if (!value) throw new Error('useUploadToken outside TokenProvider')
  return value
}
