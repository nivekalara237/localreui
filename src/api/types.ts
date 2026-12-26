export type ChangeKind = 'security' | 'added' | 'changed' | 'fixed' | 'deprecated' | 'removed'
export type ArtifactKind = 'archive' | 'binary' | 'package' | 'file' | 'source'

export interface ProductSummary {
  product: string
  displayName: string
  description: string
  latest: string | null
  updatedAt: string
}

/** An item of `GET /products/search`: the summary plus the fields used by the filters. */
export interface SearchItem extends ProductSummary {
  keywords: string[]
  labels: Record<string, string>
  license: string
  /** Whether the current version is deprecated. */
  deprecated: boolean
}

export interface SearchPage {
  apiVersion: string
  items: SearchItem[]
  total: number
  limit: number
  /** Cursor of the next page, `null` on the last one. */
  next: string | null
}

export interface Owner {
  name: string
  email?: string
}

export interface ProductLink {
  name: string
  url: string
}

export interface VersionEntry {
  version: string
  tag: string | null
  publishedAt: string
  prerelease: boolean
  securityUpdates: boolean
  deprecated: boolean
}

export interface ProductIndex {
  apiVersion: string
  product: string
  displayName: string
  description: string
  license: string
  owners: Owner[]
  links: ProductLink[]
  keywords: string[]
  labels: Record<string, string>
  install: string
  latest: string | null
  updatedAt: string
  versions: VersionEntry[]
}

export interface Change {
  kind: ChangeKind
  description: string
}

export interface Artifact {
  name: string
  kind: ArtifactKind
  format: string | null
  mediaType: string
  os: string | null
  arch: string | null
  variant: string | null
  size: number
  sha256: string
  url: string
  sbom: string | null
  signature: string | null
  certificate: string | null
}

export interface Release {
  apiVersion: string
  product: string
  displayName: string
  version: string
  tag: string | null
  previousTag: string | null
  prerelease: boolean
  commit: string | null
  builtAt: string | null
  publishedAt: string
  /** `token_id` of the upload token (12 hex characters), or `basic:<user>` for a user. */
  publishedBy: string
  deprecated: boolean
  securityUpdates: boolean
  changes: Change[]
  artifacts: Artifact[]
  checksums: { name: string; url: string; signature: string | null; certificate: string | null } | null
}

/** A version found by `GET /releases/search?publishedBy=`. */
export interface ReleaseSearchItem {
  product: string
  /** The displayName of the product card. */
  displayName: string
  version: string
  publishedAt: string
  publishedBy: string
  prerelease: boolean
  /** `false`, `true` or a message, as in index.json. */
  deprecated: boolean | string
}

export interface ReleaseSearchPage {
  apiVersion: string
  items: ReleaseSearchItem[]
  total: number
  limit: number
  /** Cursor of the next page, `null` on the last one. */
  next: string | null
}
