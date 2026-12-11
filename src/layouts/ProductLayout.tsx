import { Outlet, useOutletContext, useParams } from 'react-router-dom'
import { registry } from '@/api/client'
import type { ProductIndex } from '@/api/types'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/i18n'
import { Skeleton } from '@/components/atoms/Skeleton'
import { Async } from '@/components/organisms/Async'
import { ProductHeader } from '@/components/organisms/ProductHeader'

export function useProduct() {
  return useOutletContext<ProductIndex>()
}

export function ProductLayout() {
  const { t } = useI18n()
  const { slug = '' } = useParams()
  const { state, retry } = useAsync(() => registry.getIndex(slug), [slug])

  return (
    <Async
      state={state}
      retry={retry}
      notFound={t('error.notFound.product', { slug })}
      fallback={
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
          <Skeleton className="h-16" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      {(index) => (
        <>
          <ProductHeader index={index} />
          <div className="mx-auto max-w-6xl px-4 py-6">
            <Outlet context={index} />
          </div>
        </>
      )}
    </Async>
  )
}
