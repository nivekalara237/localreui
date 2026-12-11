import type { ReactNode } from 'react'
import type { AsyncState } from '@/hooks/useAsync'
import { ErrorState } from './ErrorState'

interface AsyncProps<T> {
  state: AsyncState<T>
  retry: () => void
  fallback: ReactNode
  /** Message shown on a 404 (§6). */
  notFound?: string
  children: (data: T) => ReactNode
}

export function Async<T>({ state, retry, fallback, notFound, children }: AsyncProps<T>) {
  if (state.status === 'loading') return <>{fallback}</>
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={retry} notFound={notFound} />
  return <>{children(state.data)}</>
}
