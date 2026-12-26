import { authorizationFor, type OidcProvider } from '@/auth/credentials'
import { basePath } from '@/config'
import { getAuthorization, rememberCsrfToken, signalUnauthorized } from '@/auth/session'
import type { Identity } from '@/auth/session'
import { BadRequestError, NotFoundError, RegistryUnavailableError, UnauthorizedError, WriteRefusedError } from './errors'
import type { RegistryClient, UploadClient } from './client'
import type { Artifact, Change, Owner, ProductIndex, ProductSummary, Release, SearchItem, SearchPage, VersionEntry } from './types'

/** Mock-only description of what a product builds; the API does not expose it. */
interface Platform {
  os: string
  archs: { arch: string; formats: string[] }[]
}

interface MockProduct extends ProductSummary {
  platforms: Platform[]
  keywords?: string[]
  deprecated?: boolean
  team?: 'plateforme' | 'qualite' | 'facturation'
  license?: string
}

const teams: Record<string, Owner> = {
  plateforme: { name: 'Équipe Plateforme', email: 'platform@corp.example' },
  qualite: { name: 'Équipe Qualité', email: 'quality@corp.example' },
  facturation: { name: 'Équipe Facturation', email: 'billing@corp.example' },
}

function card(p: MockProduct) {
  const team = p.team ?? 'plateforme'
  return {
    license: p.license ?? 'Proprietary',
    owners: [teams[team]],
    keywords: p.keywords ?? [],
    labels: { team, 'centre-de-coût': team === 'facturation' ? '7310' : '4512' } as Record<string, string>,
  }
}

const linux = (n: number): Platform => ({
  os: 'linux',
  archs: [
    { arch: 'amd64', formats: ['tar.gz', 'deb', 'rpm'] },
    { arch: 'arm64', formats: ['tar.gz', 'deb'] },
    { arch: 'armv7', formats: ['tar.gz'] },
  ].slice(0, n),
})
const windows: Platform = {
  os: 'windows',
  archs: [
    { arch: 'amd64', formats: ['zip'] },
    { arch: 'arm64', formats: ['zip'] },
  ],
}
const darwin: Platform = {
  os: 'darwin',
  archs: [
    { arch: 'arm64', formats: ['tar.gz'] },
    { arch: 'amd64', formats: ['tar.gz'] },
  ],
}
const files: Platform = { os: 'files', archs: [] }

const product = (
  slug: string,
  displayName: string,
  description: string,
  platforms: Platform[],
  latest: string | null,
  updatedAt: string,
  extra: Partial<MockProduct> = {},
): MockProduct => ({ product: slug, displayName, description, platforms, latest, updatedAt, ...extra })

const summaries: MockProduct[] = [
  product(
    'sonarbridge',
    'SonarBridge',
    'Pont entre SonarQube et les outils internes.',
    [linux(3), windows, darwin],
    'v1.4.2',
    '2026-10-10',
    { keywords: ['sonar', 'cli'], team: 'qualite' },
  ),
  product(
    'ci-bridge-vcs-gitlab',
    'VCS GitLab Plugin',
    'Publie les rapports SonarQube dans les merge requests GitLab.',
    [linux(3), windows, darwin],
    'v2.10.3',
    '2026-10-18',
    { keywords: ['sonar', 'gitlab', 'plugin'], team: 'qualite', license: 'Apache-2.0' },
  ),
  product(
    'ci-bridge-vcs-github',
    'VCS GitHub Plugin',
    'Publie les rapports SonarQube dans les pull requests GitHub.',
    [linux(3), windows, darwin],
    'v1.2.3',
    '2026-10-12',
    { keywords: ['sonar', 'github', 'plugin'], team: 'qualite', license: 'Apache-2.0' },
  ),
  product('billing-agent', 'Billing Agent', 'Agent de collecte de la facturation interne.', [linux(2)], 'v0.9.4', '2026-10-08', {
    team: 'facturation',
  }),
  product('db-migrations', 'DB Migrations', 'Scripts de migration Liquibase des bases applicatives.', [files], 'v1.0.0', '2026-10-02', {
    keywords: ['liquibase', 'sql'],
    team: 'facturation',
  }),
  product('security-policies', 'Security Policies', 'Politiques de sécurité Rego appliquées en CI.', [files], 'v3.1.0', '2026-09-29', {
    keywords: ['rego', 'opa'],
  }),
  product('legacy-reporter', 'Legacy Reporter', 'Remplacé par SonarBridge.', [linux(1), windows], 'v0.4.1', '2026-03-14', {
    deprecated: true,
  }),
  product('platform-cli', 'platform-cli', '', [linux(2), darwin], 'v0.2.0', '2026-09-20'),
  product(
    'backup-operator',
    'Backup Operator',
    'Sauvegarde planifiée des volumes persistants Kubernetes.',
    [linux(2)],
    'v1.1.0',
    '2026-09-15',
    { keywords: ['kubernetes', 'backup'] },
  ),
  product('helm-charts', 'Helm Charts', 'Charts Helm des microservices de la plateforme.', [files], 'v4.2.0', '2026-09-11', {
    keywords: ['helm', 'kubernetes'],
  }),
  product('platform-ci-templates', 'CI Templates', 'Gabarits GitLab CI partagés par les équipes.', [files], 'v2.0.1', '2026-09-04', {
    keywords: ['gitlab', 'ci'],
  }),
  product(
    'sandbox-tool',
    'Sandbox Tool',
    'Outil en cours d’évaluation, aucune version désignée comme dernière.',
    [linux(1)],
    null,
    '2026-08-31',
  ),
  product(
    'observability-agent',
    'Observability Agent',
    'Collecteur de métriques et de traces OpenTelemetry.',
    [linux(3), windows],
    'v0.7.0',
    '2026-08-30',
    { keywords: ['otel', 'metrics'] },
  ),
]

const notePool: Change[][] = [
  [
    { kind: 'security', description: 'Mise à jour de golang.org/x/net (correctif de sécurité)' },
    { kind: 'added', description: 'Export CSV des rapports de qualité' },
    { kind: 'added', description: 'Nouvelle option de configuration du délai d’attente' },
    { kind: 'changed', description: 'Les journaux sont écrits au format JSON par défaut' },
    { kind: 'fixed', description: 'Arrêt inattendu lorsque le fichier de configuration est vide' },
    { kind: 'fixed', description: 'Chemins relatifs mal résolus sous Windows' },
  ],
  [
    { kind: 'added', description: 'Prise en charge des groupes imbriqués' },
    { kind: 'fixed', description: 'Erreur 429 lors de pics de requêtes' },
  ],
  [
    { kind: 'changed', description: 'Délai d’attente par défaut porté à 30 secondes' },
    { kind: 'fixed', description: 'Doublons après une relance de pipeline' },
    { kind: 'fixed', description: 'Chemin des fichiers erroné sous Windows' },
  ],
  [
    { kind: 'security', description: 'Le token n’apparaît plus dans les journaux de débogage' },
    { kind: 'deprecated', description: 'L’option --legacy sera retirée dans la prochaine version majeure' },
  ],
  [],
  [{ kind: 'fixed', description: 'Correction d’une fuite de descripteurs de fichiers' }],
]

function fakeSha(seed: string): string {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0
  let out = ''
  while (out.length < 64) {
    h ^= h << 13
    h >>>= 0
    h ^= h >>> 17
    h ^= h << 5
    h >>>= 0
    out += h.toString(16).padStart(8, '0')
  }
  return out.slice(0, 64)
}

const osTitle: Record<string, string> = { linux: 'Linux', darwin: 'Darwin', windows: 'Windows' }
const mediaTypes: Record<string, string> = {
  'tar.gz': 'application/gzip',
  zip: 'application/zip',
  deb: 'application/vnd.debian.binary-package',
  rpm: 'application/x-rpm',
  yaml: 'application/yaml',
}
const sizes = [4823040, 4612096, 4928512, 4931584, 4718592, 5033165]

function makeArtifact(
  slug: string,
  version: string,
  name: string,
  format: string,
  os: string | null,
  arch: string | null,
  n: number,
): Artifact {
  const isPackage = format === 'deb' || format === 'rpm'
  const isFile = os === null
  const base = `/${slug}/artifacts/${version}/files/`
  return {
    name,
    kind: isFile ? 'file' : isPackage ? 'package' : 'archive',
    format,
    mediaType: mediaTypes[format] ?? 'application/octet-stream',
    os,
    arch,
    variant: null,
    size: isFile ? 2150 : sizes[n % sizes.length],
    sha256: fakeSha(name + version),
    url: base + name,
    sbom: isFile ? null : `${base}${name}.sbom.json`,
    signature: isFile || isPackage ? null : `${base}${name}.sigstore.json`,
    certificate: null,
  }
}

function buildArtifacts(p: MockProduct, version: string): Artifact[] {
  const v = version.replace(/^v/, '')
  const list: Artifact[] = []
  let n = 0
  // INSTALL.md is published from v1.1 on, to show a version without it.
  if (p.product === 'sonarbridge' && !/^v1\.0\./.test(version)) {
    list.push({
      ...makeArtifact(p.product, version, 'INSTALL.md', 'md', null, null, n++),
      mediaType: 'text/markdown',
      size: 812,
      sbom: null,
    })
  }
  for (const platform of p.platforms ?? []) {
    if (platform.archs.length === 0) {
      list.push(makeArtifact(p.product, version, `${p.product}_${v}.tar.gz`, 'tar.gz', null, null, n++))
      list.push(makeArtifact(p.product, version, 'config.example.yaml', 'yaml', null, null, n++))
      continue
    }
    for (const { arch, formats } of platform.archs) {
      for (const format of formats) {
        const name =
          format === 'deb' || format === 'rpm'
            ? `${p.product}_${v}_${arch}.${format}`
            : `${p.product}_${osTitle[platform.os]}_${arch}.${format}`
        list.push(makeArtifact(p.product, version, name, format, platform.os, arch, n++))
      }
    }
  }
  return list
}

function versionList(p: MockProduct): VersionEntry[] {
  const [a, b, c] = (p.latest ?? 'v0.1.0').slice(1).split('.').map(Number)
  const tags = [`v${a}.${b}.${c}`]
  for (let i = 1; i < 6; i++) tags.push(`v${a}.${Math.max(b - i * 2, 0)}.${i + 1}`)
  const unique = [...new Set(tags)]
  const entries = unique.map((version, i) => ({
    version,
    tag: version,
    publishedAt: new Date(Date.parse(p.updatedAt + 'T10:00:00Z') - i * 16 * 86400000).toISOString().replace('.000', ''),
    prerelease: false,
    securityUpdates: notePool[i % notePool.length].some((c) => c.kind === 'security'),
    deprecated: Boolean(p.deprecated) && (i === 0 || i === unique.length - 1),
  }))
  if (p.product === 'ci-bridge-vcs-gitlab') {
    entries.unshift({
      version: 'v2.11.0-rc.1',
      tag: 'v2.11.0-rc.1',
      publishedAt: '2026-10-19T09:30:00Z',
      prerelease: true,
      securityUpdates: false,
      deprecated: false,
    })
  }
  return entries
}

/** The three forms of `install`: a file reference, Markdown, or plain commands. */
function installField(p: MockProduct): string {
  if (p.product === 'sonarbridge') return 'file:INSTALL.md'
  if (p.product === 'billing-agent') return 'file:missing-install.md'
  if (p.product === 'db-migrations')
    return '## Appliquer les migrations\n\n1. Téléchargez l’archive depuis l’onglet Artefacts.\n2. Lancez Liquibase :\n\n```bash\nliquibase update --changelog-file=changelog.xml\n```\n\nVoir [la documentation Liquibase](https://docs.liquibase.com).'
  if (p.platforms.some((pl) => pl.os === 'linux'))
    return `curl -fsSLO https://registry.corp.example/${p.product}/artifacts/${p.latest}/files/${p.product}_Linux_amd64.tar.gz\ntar xzf ${p.product}_Linux_amd64.tar.gz`
  return ''
}

function installMarkdown(product: string, version: string): string {
  return `# Installer ${product} ${version}

## Linux et macOS

\`\`\`bash
tar xzf ${product}_Linux_amd64.tar.gz
sudo install -m 0755 ${product} /usr/local/bin/${product}
\`\`\`

## Windows

Extrayez l’archive \`.zip\`, puis ajoutez le dossier au \`PATH\`.

## Vérifier

| Commande | Résultat attendu |
| --- | --- |
| \`${product} --version\` | la version installée |

Un lien piégé ne s’ouvre pas : [cliquez ici](javascript:alert(1)).
`
}

function findProduct(slug: string): MockProduct {
  const found = summaries.find((p) => p.product === slug)
  if (!found) throw new NotFoundError(slug)
  return found
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 220))

const simulated = () => localStorage.getItem('lr-simulate')

/**
 * `lr-simulate=auth`: reads are protected (--anonymous-read=false). Demo accounts, mock only:
 * user `alice` / password `password`, or token `demo-token`.
 */
const demoAccepted = [
  authorizationFor({ scheme: 'basic', username: 'alice', password: 'password' }),
  authorizationFor({ scheme: 'bearer', token: 'demo-token' }),
]

const demoIdentities: Identity[] = [
  { method: 'basic', name: 'alice', subject: 'basic:alice', scopes: ['read', 'publish'] },
  { method: 'token', name: 'upload-token', subject: 'token:e2186dbdb1bb', tokenId: 'e2186dbdb1bb' },
]

/**
 * `lr-simulate=auth-session`: same accounts, but the server opens cookie sessions (`auth.session`).
 * `lr-simulate=oidc`: the same, plus an OIDC issuer "Demo SSO" (form: alice / password; the redirect
 * comes back with `login_error=denied`, the mock having no issuer to send the person to; its logout
 * comes back with `logout=done`).
 * The mock has no server to hold a cookie: the session is this variable, lost on reload.
 */
let mockSession: Identity | null = null

const cookieSimulated = () => simulated() === 'auth-session' || simulated() === 'oidc'

const demoProvider: OidcProvider = {
  name: 'demo',
  label: 'Demo SSO',
  redirect: true,
  selfLogin: true,
  login: '/auth/oidc/demo/login',
  logout: '/auth/oidc/demo/logout',
}

function checkAvailable() {
  if (simulated() === 'down') throw new RegistryUnavailableError('/api/products')
  const refused = (simulated() === 'auth' && !demoAccepted.includes(getAuthorization() ?? '')) || (cookieSimulated() && !mockSession)
  if (refused) {
    // A cookie-session server answers `WWW-Authenticate: Session`: no scheme the parser keeps.
    const schemes: ('basic' | 'bearer')[] = simulated() === 'auth' ? ['basic', 'bearer'] : []
    signalUnauthorized(schemes)
    throw new UnauthorizedError(schemes)
  }
}

/** The current version: the latest one, else the highest (here: the most recent). */
function current(p: MockProduct): VersionEntry | undefined {
  const versions = versionList(p)
  return versions.find((v) => v.version === p.latest) ?? versions[0]
}

function toItem(p: MockProduct): SearchItem {
  const { license, keywords, labels } = card(p)
  const { product, displayName, description, latest, updatedAt } = p
  return { product, displayName, description, latest, updatedAt, keywords, labels, license, deprecated: Boolean(current(p)?.deprecated) }
}

const searchParams = ['q', 'keyword', 'label', 'owner', 'license', 'deprecated', 'prerelease', 'updatedSince', 'sort', 'limit', 'cursor']

/** Same rules as the server (spec 7.1), with an offset as cursor. */
function search(params: URLSearchParams): SearchPage {
  const invalid = [...new Set([...params.keys()].filter((k) => !searchParams.includes(k)))]
  const limit = Number(params.get('limit') ?? 25)
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) invalid.push('limit')
  const sort = params.get('sort') ?? 'product'
  const sortKey = sort.replace(/^-/, '') as 'product' | 'displayName' | 'updatedAt'
  if (!['product', 'displayName', 'updatedAt'].includes(sortKey)) invalid.push('sort')
  for (const k of ['deprecated', 'prerelease']) if (params.has(k) && !['true', 'false'].includes(params.get(k)!)) invalid.push(k)
  const labels = params.getAll('label')
  if (labels.some((l) => !/^[^=]+=.*$/.test(l))) invalid.push('label')
  const since = params.get('updatedSince')
  if (since && !/^\d{4}-\d{2}-\d{2}$/.test(since)) invalid.push('updatedSince')
  if (invalid.length) throw new BadRequestError(`invalid parameters: ${invalid.join(', ')}`)

  const lower = (v: string) => v.toLowerCase()
  const q = lower(params.get('q') ?? '')
  const owner = lower(params.get('owner') ?? '')
  const license = lower(params.get('license') ?? '')
  const matches = summaries.filter((p) => {
    const item = toItem(p)
    const owners = card(p).owners
    const entry = current(p)
    return (
      (!q || [p.product, p.displayName, p.description, ...item.keywords].some((v) => lower(v).includes(q))) &&
      params.getAll('keyword').every((k) => item.keywords.some((x) => lower(x) === lower(k))) &&
      labels.every((l) => {
        const [key, ...rest] = l.split('=')
        return item.labels[key] === rest.join('=')
      }) &&
      (!owner || owners.some((o) => lower(o.name).includes(owner) || lower(o.email ?? '') === owner)) &&
      (!license || lower(item.license) === license) &&
      (!params.has('deprecated') || String(item.deprecated) === params.get('deprecated')) &&
      (!params.has('prerelease') || String(Boolean(entry?.prerelease)) === params.get('prerelease')) &&
      (!since || p.updatedAt.slice(0, 10) >= since)
    )
  })
  const direction = sort.startsWith('-') ? -1 : 1
  matches.sort((a, b) => direction * a[sortKey].localeCompare(b[sortKey]) || a.product.localeCompare(b.product))
  const offset = Number(params.get('cursor') ?? 0)
  const page = matches.slice(offset, offset + limit)
  const next = offset + limit < matches.length ? String(offset + limit) : null
  return { apiVersion: 'local-registry/v1', items: page.map(toItem), total: matches.length, limit, next }
}

/** True when the demo data already holds this version. */
function isPublished(product: string, version: string): boolean {
  const found = summaries.find((p) => p.product === product)
  return found ? versionList(found).some((v) => v.version === version) : false
}

/** Waits like a request would, and gives up when the publish is cancelled. */
function sendDelay(signal?: AbortSignal, ms = 180): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('aborted', 'AbortError'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('aborted', 'AbortError'))
    })
  })
}

/**
 * The publish routes of the mock: nothing is stored. Without a session, the writes answer 401 as the
 * server would; a published version of the demo data answers 409.
 */
const mockUploads: UploadClient = {
  async putFile(product, version, name, body, _sha256, signal) {
    await sendDelay(signal)
    if (!mockSession) throw new WriteRefusedError(401, 'unauthorized')
    if (isPublished(product, version))
      throw new WriteRefusedError(409, `version ${product}/${version} is already published and cannot be changed`)
    return { name, size: body.size, sha256: '' }
  },
  async startUpload(_product, _version, _name, size, signal) {
    await sendDelay(signal)
    const partSize = 64 * 1024 * 1024
    return { uploadId: 'MOCKUPLOAD', partSize, partsCount: Math.ceil(size / partSize) }
  },
  async putPart(_product, _version, _uploadId, _number, _body, _sha256, signal) {
    await sendDelay(signal)
  },
  async completeUpload(_product, _version, _uploadId, sha256, signal) {
    await sendDelay(signal)
    return { name: '', size: 0, sha256 }
  },
  async cancelUpload() {},
  async publish(_product, _version, _latest, signal) {
    await sendDelay(signal, 400)
  },
}

export const mockClient: RegistryClient = {
  uploads: mockUploads,
  async listProducts() {
    await wait()
    checkAvailable()
    return summaries.map(({ product, displayName, description, latest, updatedAt }) => ({
      product,
      displayName,
      description,
      latest,
      updatedAt,
    }))
  },

  // An older server: the route is absent, the profile falls back to reading the indexes.
  async searchReleases() {
    await wait()
    throw new NotFoundError('/releases/search')
  },

  async searchProducts(params) {
    await wait()
    checkAvailable()
    return search(params)
  },

  async getIndex(slug) {
    await wait()
    checkAvailable()
    const p = findProduct(slug)
    const index: ProductIndex = {
      apiVersion: 'local-registry/v1',
      product: p.product,
      displayName: p.displayName,
      description: p.description,
      ...card(p),
      links: [
        { name: 'Code source', url: `https://git.corp.example/platform/${p.product}` },
        { name: 'Documentation', url: `https://docs.corp.example/${p.product}` },
      ],
      install: installField(p),
      latest: p.latest,
      updatedAt: p.updatedAt,
      versions: versionList(p),
    }
    return index
  },

  async getRelease(slug, version) {
    await wait()
    checkAvailable()
    const p = findProduct(slug)
    const versions = versionList(p)
    const wanted = version === 'latest' ? p.latest : version
    if (!wanted) throw new NotFoundError(`${slug}@latest`)
    const position = versions.findIndex((v) => v.version === wanted)
    if (position < 0) throw new NotFoundError(`${slug}@${version}`)
    const entry = versions[position]
    const notesIndex = Math.max(
      versions.findIndex((v) => !v.prerelease && v.version === entry.version),
      0,
    )
    const release: Release = {
      apiVersion: 'local-registry/v1',
      product: p.product,
      displayName: p.displayName,
      version: entry.version,
      tag: entry.tag,
      previousTag: versions[position + 1]?.version ?? null,
      prerelease: entry.prerelease,
      commit: '9c9d7664ceef',
      builtAt: entry.publishedAt,
      publishedAt: entry.publishedAt,
      publishedBy: 'e2186dbdb1bb',
      deprecated: entry.deprecated,
      securityUpdates: entry.securityUpdates,
      changes: entry.prerelease ? [] : notePool[notesIndex % notePool.length],
      artifacts: buildArtifacts(p, entry.version),
      checksums: {
        name: `${p.product}_${entry.version.replace(/^v/, '')}_checksums.txt`,
        url: `/${p.product}/artifacts/${entry.version}/files/${p.product}_${entry.version.replace(/^v/, '')}_checksums.txt`,
        signature: `/${p.product}/artifacts/${entry.version}/files/${p.product}_${entry.version.replace(/^v/, '')}_checksums.txt.sigstore.json`,
        certificate: null,
      },
    }
    return release
  },

  async getText(url) {
    await wait()
    checkAvailable()
    const file = url.split('/').pop() ?? ''
    if (file !== 'INSTALL.md') throw new NotFoundError(url)
    const [, product, , version] = url.split('/')
    return installMarkdown(product, version)
  },

  async getBlob(url) {
    await wait()
    checkAvailable()
    // No real file in the mock: a text stand-in named after the requested one.
    return new Blob([`mock content of ${url}\n`], { type: 'text/plain' })
  },

  async whoami(authorization) {
    await wait()
    const index = demoAccepted.indexOf(authorization)
    if (index >= 0) return demoIdentities[index]
    throw new UnauthorizedError(['basic', 'bearer'])
  },

  async authCapabilities() {
    const session = cookieSimulated()
    return {
      schemes: session || simulated() === 'auth' ? ['basic', 'bearer'] : [],
      session,
      oidc: simulated() === 'oidc' ? [demoProvider] : [],
    }
  },

  async providerLogin(_provider, username, password) {
    await wait()
    if (username !== 'alice' || password !== 'password') throw new UnauthorizedError([])
    mockSession = { method: 'oidc', name: 'alice', subject: 'oauth2:demo:5f0c9d2e', email: 'alice@example.com', scopes: ['read'] }
    rememberCsrfToken('mock-csrf')
    return mockSession
  },

  providerRedirectUrl(_provider, returnTo) {
    return `${basePath}${returnTo}${returnTo.includes('?') ? '&' : '?'}login_error=denied`
  },

  async currentSession() {
    return mockSession
  },

  logoutAtProvider(_provider, _csrfToken, returnTo) {
    mockSession = null
    window.location.assign(`${basePath}${returnTo}${returnTo.includes('?') ? '&' : '?'}logout=done`)
  },

  async openSession(authorization) {
    await wait()
    const index = demoAccepted.indexOf(authorization)
    if (index < 0) throw new UnauthorizedError([])
    mockSession = demoIdentities[index]
    return mockSession
  },

  async closeSession() {
    await wait()
    mockSession = null
  },
}
