import type { ReactNode } from 'react'
import type { AsyncState } from '@/hooks/useAsync'
import { ErrorState } from './ErrorState'

interface AsyncProps<T> {
  state: AsyncState<T>
  retry: () => void
  fallback: ReactNode
  resource?: string
  children: (data: T) => ReactNode
}

export function Async<T>({ state, retry, fallback, resource, children }: AsyncProps<T>) {
  if (state.status === 'loading') return <>{fallback}</>
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={retry} resource={resource} />
  return <>{children(state.data)}</>
}
