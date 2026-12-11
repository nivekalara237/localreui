/**
 * The `install` field of the product card (registry.yaml) holds one of:
 * - a file reference, `file:install.md`: a file of the latest version, read through its download URL;
 * - Markdown;
 * - plain text, usually commands.
 */
export type InstallSource =
  | { kind: 'empty' }
  | { kind: 'file'; name: string }
  | { kind: 'markdown'; text: string }
  | { kind: 'text'; text: string }

const FILE_PREFIX = /^file:\s*/i

// Block-level Markdown only: inline marks (`*`, `_`) are common in shell commands.
const MARKDOWN = [
  /^#{1,6}\s/m, // heading
  /^```/m, // fenced code
  /^\s*[-*+]\s+\S/m, // list
  /^\s*\d+\.\s+\S/m, // numbered list
  /\[[^\]]+\]\([^)]+\)/, // link
  /^>\s/m, // quote
  /^\|.+\|\s*$/m, // table
]

export const looksLikeMarkdown = (text: string) => MARKDOWN.some((re) => re.test(text))

export const isMarkdownFile = (name: string) => /\.(md|markdown)$/i.test(name)

export function parseInstall(install: string | undefined): InstallSource {
  const value = (install ?? '').trim()
  if (!value) return { kind: 'empty' }
  if (FILE_PREFIX.test(value) && !value.includes('\n')) {
    const name = value.replace(FILE_PREFIX, '').trim()
    if (name) return { kind: 'file', name }
  }
  return looksLikeMarkdown(value) ? { kind: 'markdown', text: value } : { kind: 'text', text: value }
}

/** Files above this size are not shown inline: the user downloads them. */
export const MAX_INLINE_BYTES = 512 * 1024
