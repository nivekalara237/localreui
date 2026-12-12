import { MAX_HASH_BYTES, parseChecksums } from './hash'
import { fileRole, isValidName, LIMITS, needsChecksum, SERVER_FILES, type FileRole } from './names'

export interface StagedFile {
  id: string
  file: File
  role: FileRole
  /** Hex sha256; `null` while computing; `'skipped'` for a file too large to hash in the browser. */
  sha256: string | null | 'skipped'
}

export interface Issue {
  key: string
  vars?: Record<string, string | number>
}

export const sendMode = (size: number) => (size > LIMITS.maxSimpleFileSize ? 'parts' : 'simple')
export const partsCount = (size: number) => Math.ceil(size / LIMITS.partSize)

let next = 0
export function stage(file: File): StagedFile {
  return { id: `f${++next}`, file, role: fileRole(file.name), sha256: file.size > MAX_HASH_BYTES ? 'skipped' : null }
}

/** The server would refuse this file on upload: it is not sent. */
export function fileError(f: StagedFile, all: StagedFile[]): Issue | null {
  const name = f.file.name
  if (name === 'registry.yaml') return { key: 'publish.files.err.card' }
  if (SERVER_FILES.includes(name)) return { key: 'publish.files.err.reserved' }
  if (!isValidName(name)) return { key: 'publish.files.err.name' }
  if (f.file.size === 0) return { key: 'publish.files.err.empty' }
  if (f.file.size > LIMITS.maxFileSize) return { key: 'publish.files.err.tooLarge' }
  if (all.find((o) => o.file.name === name)?.id !== f.id) return { key: 'publish.files.err.duplicate' }
  const firstChecksums = all.find((o) => o.role === 'checksums')
  if (f.role === 'checksums' && firstChecksums && firstChecksums.id !== f.id)
    return { key: 'publish.files.err.checksumsTwice', vars: { other: firstChecksums.file.name } }
  return null
}

/** Checks the publish would fail on (checks 6, 7 and 11), before anything is sent. */
export async function versionIssues(files: StagedFile[]): Promise<Issue[]> {
  const valid = files.filter((f) => !fileError(f, files))
  const issues: Issue[] = []
  if (!valid.some((f) => f.role === 'artifact')) issues.push({ key: 'publish.files.err.noArtifact' })

  const checksums = valid.find((f) => f.role === 'checksums')
  if (checksums && checksums.file.size <= 1024 * 1024) {
    const parsed = parseChecksums(await checksums.file.text())
    if ('badLine' in parsed) {
      issues.push({ key: 'publish.files.err.checksumsLine', vars: { name: checksums.file.name, line: parsed.badLine } })
    } else {
      for (const f of valid.filter((v) => needsChecksum(v.role))) {
        const expected = parsed.entries.get(f.file.name)
        if (!expected) issues.push({ key: 'publish.files.err.notListed', vars: { name: f.file.name, checksums: checksums.file.name } })
        else if (typeof f.sha256 === 'string' && f.sha256 !== 'skipped' && f.sha256 !== expected)
          issues.push({ key: 'publish.files.err.mismatch', vars: { name: f.file.name, checksums: checksums.file.name } })
      }
    }
  }
  return issues
}

/** Upload order: artifacts.json last, as the server requires. */
export const uploadOrder = (files: StagedFile[]) =>
  [...files].sort((a, b) => Number(a.role === 'artifactsJson') - Number(b.role === 'artifactsJson'))
