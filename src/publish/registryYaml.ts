import type { ProductIndex } from '@/api/types'

/** The product card as a form (reference/registry-yaml.md). */
export interface CardForm {
  displayName: string
  description: string
  license: string
  owners: { name: string; email: string }[]
  links: { name: string; url: string }[]
  keywords: string[]
  /** `key=value` */
  labels: string[]
  install: string
  deprecated: boolean
  deprecatedMessage: string
}

export const emptyCard: CardForm = {
  displayName: '',
  description: '',
  license: '',
  owners: [],
  links: [],
  keywords: [],
  labels: [],
  install: '',
  deprecated: false,
  deprecatedMessage: '',
}

/** Starts from the current card of an existing product: a new version usually changes little of it. */
export function cardFromIndex(index: ProductIndex): CardForm {
  return {
    displayName: index.displayName,
    description: index.description,
    license: index.license,
    owners: index.owners.map((o) => ({ name: o.name, email: o.email ?? '' })),
    links: index.links.map((l) => ({ name: l.name, url: l.url })),
    keywords: [...index.keywords],
    labels: Object.entries(index.labels ?? {}).map(([k, v]) => `${k}=${v}`),
    install: index.install,
    deprecated: false,
    deprecatedMessage: '',
  }
}

export const LIMITS = { displayName: 100, description: 500, keywords: 20, labels: 50, installBytes: 10 * 1024, fileBytes: 64 * 1024 }

const bytes = (text: string) => new TextEncoder().encode(text).length

const isHttpUrl = (url: string) => {
  try {
    const u = new URL(url)
    return (u.protocol === 'http:' || u.protocol === 'https:') && Boolean(u.host)
  } catch {
    return false
  }
}

/** Same checks as the server, so the 422 is caught before sending. Values are message keys with their variables. */
export function validateCard(c: CardForm): Record<string, { key: string; vars?: Record<string, string | number> }> {
  const errors: Record<string, { key: string; vars?: Record<string, string | number> }> = {}
  if (c.displayName.length > LIMITS.displayName) errors.displayName = { key: 'publish.err.tooLong', vars: { max: LIMITS.displayName } }
  if (c.description.length > LIMITS.description) errors.description = { key: 'publish.err.tooLong', vars: { max: LIMITS.description } }
  if (c.keywords.length > LIMITS.keywords) errors.keywords = { key: 'publish.err.tooMany', vars: { max: LIMITS.keywords } }
  if (c.labels.length > LIMITS.labels) errors.labels = { key: 'publish.err.tooMany', vars: { max: LIMITS.labels } }
  if (bytes(c.install) > LIMITS.installBytes) errors.install = { key: 'publish.err.tooLarge', vars: { max: '10 KiB' } }
  c.owners.forEach((o, i) => {
    if (!o.name.trim()) errors[`owners.${i}.name`] = { key: 'publish.err.required' }
    if (o.email.trim() && !o.email.includes('@')) errors[`owners.${i}.email`] = { key: 'publish.err.email' }
  })
  c.links.forEach((l, i) => {
    if (!l.name.trim()) errors[`links.${i}.name`] = { key: 'publish.err.required' }
    if (!isHttpUrl(l.url.trim())) errors[`links.${i}.url`] = { key: 'publish.err.url' }
  })
  return errors
}

// JSON strings are valid YAML: every value is quoted, so `yes`, `4512` or `: ` cannot change type.
const q = (value: string) => JSON.stringify(value)

function block(text: string): string {
  const body = text.replace(/\r\n/g, '\n').replace(/\n+$/, '')
  // A literal block cannot start with an indented line without an indentation indicator: quote instead.
  if (/^\s/.test(body)) return ` ${q(body)}`
  return ` |\n${body
    .split('\n')
    .map((line) => (line ? `  ${line}` : ''))
    .join('\n')}`
}

export function toYaml(c: CardForm): string {
  const out = ['apiVersion: local-registry/v1']
  if (c.displayName.trim()) out.push(`displayName: ${q(c.displayName.trim())}`)
  if (c.description.trim()) out.push(`description: ${q(c.description.trim())}`)
  if (c.license.trim()) out.push(`license: ${q(c.license.trim())}`)
  const owners = c.owners.filter((o) => o.name.trim() || o.email.trim())
  if (owners.length) {
    out.push('owners:')
    for (const o of owners) {
      out.push(`  - name: ${q(o.name.trim())}`)
      if (o.email.trim()) out.push(`    email: ${q(o.email.trim())}`)
    }
  }
  const links = c.links.filter((l) => l.name.trim() || l.url.trim())
  if (links.length) {
    out.push('links:')
    for (const l of links) out.push(`  - name: ${q(l.name.trim())}`, `    url: ${q(l.url.trim())}`)
  }
  if (c.keywords.length) out.push(`keywords: [${c.keywords.map(q).join(', ')}]`)
  if (c.labels.length) {
    out.push('labels:')
    for (const label of c.labels) {
      const [key, ...rest] = label.split('=')
      out.push(`  ${q(key)}: ${q(rest.join('='))}`)
    }
  }
  if (c.install.trim()) out.push(c.install.trim().includes('\n') ? `install:${block(c.install)}` : `install: ${q(c.install.trim())}`)
  if (c.deprecated) out.push(`deprecated: ${c.deprecatedMessage.trim() ? q(c.deprecatedMessage.trim()) : 'true'}`)
  return out.join('\n') + '\n'
}
