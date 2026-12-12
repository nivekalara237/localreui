import type { ProductIndex, ProductSummary } from '@/api/types'
import type { StagedFile } from './files'
import { isReservedProduct, isReservedVersion, isValidName } from './names'
import { emptyCard, LIMITS, validateCard, type CardForm } from './registryYaml'

export interface Draft {
  mode: 'existing' | 'new'
  product: string
  /** Index of the chosen existing product: its card fills the form, its versions are taken. */
  index: ProductIndex | null
  version: string
  cardMode: 'form' | 'file'
  card: CardForm
  cardFile: { name: string; size: number; text: string } | null
  files: StagedFile[]
  latest: boolean
}

export const emptyDraft: Draft = {
  mode: 'existing',
  product: '',
  index: null,
  version: '',
  cardMode: 'form',
  card: emptyCard,
  cardFile: null,
  files: [],
  latest: true,
}

export type Issue = { key: string; vars?: Record<string, string | number> }

export function productIssue(d: Draft, products: ProductSummary[]): Issue | null {
  if (!d.product) return { key: d.mode === 'existing' ? 'publish.target.err.pick' : 'publish.err.required' }
  if (!isValidName(d.product)) return { key: 'publish.err.name' }
  if (isReservedProduct(d.product)) return { key: 'publish.err.reserved' }
  if (d.mode === 'new' && products.some((p) => p.product === d.product)) return { key: 'publish.target.err.exists' }
  return null
}

export function versionIssue(d: Draft): Issue | null {
  if (!d.version) return { key: 'publish.err.required' }
  if (!isValidName(d.version)) return { key: 'publish.err.name' }
  if (isReservedVersion(d.version)) return { key: 'publish.err.reserved' }
  if (d.index?.versions.some((v) => v.version === d.version)) return { key: 'publish.target.err.published' }
  return null
}

export function cardFileIssue(d: Draft): Issue | null {
  if (!d.cardFile) return { key: 'publish.card.err.noFile' }
  if (d.cardFile.size > LIMITS.fileBytes) return { key: 'publish.err.tooLarge', vars: { max: '64 KiB' } }
  if (!/^apiVersion:\s*["']?local-registry\/v1["']?\s*$/m.test(d.cardFile.text)) return { key: 'publish.card.err.apiVersion' }
  return null
}

export const cardReady = (d: Draft) => (d.cardMode === 'form' ? Object.keys(validateCard(d.card)).length === 0 : !cardFileIssue(d))
