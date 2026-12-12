// Writes THIRD-PARTY-LICENSES: the license text of every production dependency, the ones
// bundled into the interface included (MIT and BSD require shipping their text).
// Usage: node scripts/third-party-licenses.mjs [output]
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const output = process.argv[2] ?? 'THIRD-PARTY-LICENSES'
const root = process.cwd()
const tree = JSON.parse(
  execFileSync('npm', ['ls', '--omit=dev', '--all', '--json', '--long'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }),
)

const packages = new Map()
;(function walk(deps = {}) {
  for (const dep of Object.values(deps)) {
    if (dep.path && dep.path !== root && !packages.has(dep.path)) packages.set(dep.path, dep)
    walk(dep.dependencies)
  }
})(tree.dependencies)

const sections = [...packages.values()]
  .sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`))
  .map((pkg) => {
    const file = readdirSync(pkg.path).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f))
    const text = file
      ? readFileSync(join(pkg.path, file), 'utf8').trim()
      : `License: ${pkg.license ?? 'unknown'} (no license file in the package)`
    return `${'='.repeat(80)}\n${pkg.name}@${pkg.version} — ${pkg.license ?? 'unknown'}\n${'='.repeat(80)}\n\n${text}\n`
  })

writeFileSync(output, `Third-party licenses of localreui (${sections.length} packages)\n\n${sections.join('\n')}`)
console.log(`${output}: ${sections.length} packages`)
