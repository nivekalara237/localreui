import { useOutletContext } from 'react-router-dom'
import type { ProductIndex } from '@/api/types'

/** The index of the product, loaded once by ProductLayout for all its tabs. */
export function useProduct() {
  return useOutletContext<ProductIndex>()
}
