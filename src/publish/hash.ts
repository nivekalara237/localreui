/** Above this size the browser would hold the whole file in memory: the sha256 is left to the upload. */
export const MAX_HASH_BYTES = 512 * 1024 * 1024

export async function sha256(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Lines `<sha256>  <name>` (or `*name`); blank lines ignored. Returns the map, or the first invalid line. */
export function parseChecksums(text: string): { entries: Map<string, string> } | { badLine: number } {
  const entries = new Map<string, string>()
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    const match = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(line)
    if (!match) return { badLine: i + 1 }
    entries.set(match[2].replace(/^\*/, ''), match[1].toLowerCase())
  }
  return { entries }
}
