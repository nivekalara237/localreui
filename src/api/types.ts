export type ChangeKind = 'security' | 'added' | 'changed' | 'fixed' | 'deprecated' | 'removed'
export type ArtifactKind = 'archive' | 'binary' | 'package' | 'file' | 'source'

export interface Platform {
  os: string
  archs: { arch: string; formats: string[] }[]
}

export interface ProductSummary {
  product: string
  displayName: string
  description: string
  latest: string | null
  updatedAt: string
  deprecated?: boolean
  keywords?: string[]
  platforms?: Platform[]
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
  readme?: string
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
  product: string
  displayName: string
  version: string
  tag: string | null
  previousTag: string | null
  prerelease: boolean
  commit: string | null
  builtAt: string | null
  publishedAt: string
  publishedBy: string
  deprecated: boolean
  securityUpdates: boolean
  changes: Change[]
  artifacts: Artifact[]
  checksums: { name: string; url: string; signature: string | null; certificate: string | null } | null
}
