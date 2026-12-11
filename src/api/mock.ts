import { NotFoundError, RegistryUnavailableError } from './errors'
import type { RegistryClient } from './client'
import type { Artifact, Change, Platform, ProductIndex, ProductSummary, Release, VersionEntry } from './types'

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
  latest: string,
  updatedAt: string,
  extra: Partial<ProductSummary> = {},
): ProductSummary => ({ product: slug, displayName, description, platforms, latest, updatedAt, ...extra })

const summaries: ProductSummary[] = [
  product('sonarbridge', 'SonarBridge', 'Pont entre SonarQube et les outils internes.', [linux(3), windows, darwin], 'v1.4.2', '2026-10-10', { keywords: ['sonar', 'cli'] }),
  product('ci-bridge-vcs-gitlab', 'VCS GitLab Plugin', 'Publie les rapports SonarQube dans les merge requests GitLab.', [linux(3), windows, darwin], 'v2.10.3', '2026-10-18', { keywords: ['sonar', 'gitlab', 'plugin'] }),
  product('ci-bridge-vcs-github', 'VCS GitHub Plugin', 'Publie les rapports SonarQube dans les pull requests GitHub.', [linux(3), windows, darwin], 'v1.2.3', '2026-10-12', { keywords: ['sonar', 'github', 'plugin'] }),
  product('billing-agent', 'Billing Agent', 'Agent de collecte de la facturation interne.', [linux(2)], 'v0.9.4', '2026-10-08'),
  product('db-migrations', 'DB Migrations', 'Scripts de migration Liquibase des bases applicatives.', [files], 'v1.0.0', '2026-10-02', { keywords: ['liquibase', 'sql'] }),
  product('security-policies', 'Security Policies', 'Politiques de sécurité Rego appliquées en CI.', [files], 'v3.1.0', '2026-09-29', { keywords: ['rego', 'opa'] }),
  product('legacy-reporter', 'Legacy Reporter', 'Remplacé par SonarBridge.', [linux(1), windows], 'v0.4.1', '2026-03-14', { deprecated: true }),
  product('platform-cli', 'platform-cli', '', [linux(2), darwin], 'v0.2.0', '2026-09-20'),
  product('backup-operator', 'Backup Operator', 'Sauvegarde planifiée des volumes persistants Kubernetes.', [linux(2)], 'v1.1.0', '2026-09-15', { keywords: ['kubernetes', 'backup'] }),
  product('helm-charts', 'Helm Charts', 'Charts Helm des microservices de la plateforme.', [files], 'v4.2.0', '2026-09-11', { keywords: ['helm', 'kubernetes'] }),
  product('platform-ci-templates', 'CI Templates', 'Gabarits GitLab CI partagés par les équipes.', [files], 'v2.0.1', '2026-09-04', { keywords: ['gitlab', 'ci'] }),
  product('observability-agent', 'Observability Agent', 'Collecteur de métriques et de traces OpenTelemetry.', [linux(3), windows], 'v0.7.0', '2026-08-30', { keywords: ['otel', 'metrics'] }),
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
const mediaTypes: Record<string, string> = { 'tar.gz': 'application/gzip', zip: 'application/zip', deb: 'application/vnd.debian.binary-package', rpm: 'application/x-rpm', yaml: 'application/yaml' }
const sizes = [4823040, 4612096, 4928512, 4931584, 4718592, 5033165]

function makeArtifact(slug: string, version: string, name: string, format: string, os: string | null, arch: string | null, n: number): Artifact {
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

function buildArtifacts(p: ProductSummary, version: string): Artifact[] {
  const v = version.replace(/^v/, '')
  const list: Artifact[] = []
  let n = 0
  for (const platform of p.platforms ?? []) {
    if (platform.archs.length === 0) {
      list.push(makeArtifact(p.product, version, `${p.product}_${v}.tar.gz`, 'tar.gz', null, null, n++))
      list.push(makeArtifact(p.product, version, 'config.example.yaml', 'yaml', null, null, n++))
      continue
    }
    for (const { arch, formats } of platform.archs) {
      for (const format of formats) {
        const name = format === 'deb' || format === 'rpm' ? `${p.product}_${v}_${arch}.${format}` : `${p.product}_${osTitle[platform.os]}_${arch}.${format}`
        list.push(makeArtifact(p.product, version, name, format, platform.os, arch, n++))
      }
    }
  }
  return list
}

function versionList(p: ProductSummary): VersionEntry[] {
  const [a, b, c] = (p.latest ?? 'v0.0.0').slice(1).split('.').map(Number)
  const tags = [`v${a}.${b}.${c}`]
  for (let i = 1; i < 6; i++) tags.push(`v${a}.${Math.max(b - i * 2, 0)}.${i + 1}`)
  const unique = [...new Set(tags)]
  const entries = unique.map((version, i) => ({
    version,
    tag: version,
    publishedAt: new Date(Date.parse(p.updatedAt + 'T10:00:00Z') - i * 16 * 86400000).toISOString().replace('.000', ''),
    prerelease: false,
    securityUpdates: notePool[i % notePool.length].some((c) => c.kind === 'security'),
    deprecated: Boolean(p.deprecated) && i === unique.length - 1,
  }))
  if (p.product === 'ci-bridge-vcs-gitlab') {
    entries.unshift({ version: 'v2.11.0-rc.1', tag: 'v2.11.0-rc.1', publishedAt: '2026-10-19T09:30:00Z', prerelease: true, securityUpdates: false, deprecated: false })
  }
  return entries
}

function readme(p: ProductSummary): string {
  const hasBinary = (p.platforms ?? []).some((pl) => pl.os === 'linux')
  const install = hasBinary
    ? `Téléchargez l’archive correspondant à votre plateforme depuis l’onglet Artefacts, puis extrayez-la :

\`\`\`bash
tar xzf ${p.product}_Linux_amd64.tar.gz
sudo install -m 0755 ${p.product} /usr/local/bin/${p.product}
\`\`\``
    : 'Les fichiers sont à récupérer depuis l’onglet Artefacts et à copier dans le dépôt ou le répertoire cible.'
  return `## Présentation

${p.description || 'Aucune description fournie.'}

## Installation

${install}

## Prérequis

- Accès réseau au registry
- ${hasBinary ? 'Droits d’écriture dans `/usr/local/bin`' : 'Droits d’écriture sur le répertoire cible'}

## Configuration

\`\`\`yaml
registry:
  url: https://registry.corp.example
  product: ${p.product}
\`\`\`
`
}

function findProduct(slug: string): ProductSummary {
  const found = summaries.find((p) => p.product === slug)
  if (!found) throw new NotFoundError(slug)
  return found
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 220))

function checkAvailable() {
  if (localStorage.getItem('lr-simulate') === 'down') throw new RegistryUnavailableError('/api/products')
}

export const mockClient: RegistryClient = {
  async listProducts() {
    await wait()
    checkAvailable()
    return summaries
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
      license: 'Proprietary',
      owners: [{ name: 'Équipe Plateforme', email: 'platform@corp.example' }],
      links: [
        { name: 'Code source', url: `https://git.corp.example/platform/${p.product}` },
        { name: 'Documentation', url: `https://docs.corp.example/${p.product}` },
      ],
      keywords: p.keywords ?? [],
      labels: { domaine: 'plateforme', 'centre-de-coût': '4512' },
      install: '',
      readme: readme(p),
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
    const position = versions.findIndex((v) => v.version === wanted)
    if (position < 0) throw new NotFoundError(`${slug}@${version}`)
    const entry = versions[position]
    const notesIndex = Math.max(versions.findIndex((v) => !v.prerelease && v.version === entry.version), 0)
    const release: Release = {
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
}
