/** Rules of the server for names and files (reference/upload-rules.md). */

const NAME = /^[A-Za-z0-9._-]+$/

/** `{product}`, `{version}` and `{name}`: `[A-Za-z0-9._-]+`, neither `.` nor `..`. */
export const isValidName = (name: string) => NAME.test(name) && name !== '.' && name !== '..'

export const isReservedProduct = (name: string) => name === 'products'
export const isReservedVersion = (name: string) => name === 'latest'

/** Written by the server: uploading them answers 400. */
export const SERVER_FILES = ['release.json', 'artifacts.goreleaser.json', 'index.json']

/** A version with a hyphen is a pre-release in semver (`v2.0.0-rc.1`). */
export const looksLikePrerelease = (version: string) => /^v?\d+\.\d+\.\d+-/.test(version)

export type FileRole = 'artifact' | 'changelog' | 'checksums' | 'metadata' | 'artifactsJson' | 'attachment'

export function fileRole(name: string): FileRole {
  const lower = name.toLowerCase()
  if (name === 'CHANGELOG.md') return 'changelog'
  if (lower.endsWith('checksums.txt')) return 'checksums'
  if (name === 'metadata.json') return 'metadata'
  if (name === 'artifacts.json') return 'artifactsJson'
  if (/\.(sig|pem)$/i.test(name) || lower.endsWith('.sigstore.json')) return 'attachment'
  return 'artifact'
}

/**
 * Files a checksums file must list (check 7). Not artifacts.json: the server rewrites it, and
 * exempts it like the files it writes (`unchecked()` in internal/endpoints/upload.go).
 */
export const needsChecksum = (role: FileRole) => role === 'artifact'

/** Defaults of `GET /capabilities`, used until the server is asked. */
export const LIMITS = {
  maxSimpleFileSize: 200 * 1024 * 1024,
  partSize: 64 * 1024 * 1024,
  maxFileSize: 1024 ** 4,
}
