// Packs dist/ into dist.gz (tar.gz), the archive Local Registry embeds (build tag webapp).
// Contract with the server: index.html and assets/ at the root of the archive, licenses next to them.
// Usage, after `npm run build:embedded`: node scripts/package-embedded.mjs
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = 'dist'
const archive = 'dist.gz'

for (const required of ['index.html', 'assets']) {
  if (!existsSync(join(dist, required))) throw new Error(`${dist}/${required} is missing: run npm run build:embedded first`)
}
// The server of the interface owns these paths: the archive must not shadow them.
for (const reserved of ['config.json', 'healthz']) {
  if (existsSync(join(dist, reserved))) throw new Error(`${dist}/${reserved} is reserved to the server`)
}

// The server serves the interface at the root of its port: every file index.html loads must exist at
// that path in the archive. A build with another base (/ui/, the standalone image) fails here.
const html = readFileSync(join(dist, 'index.html'), 'utf8')
const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((url) => !/^(?:[a-z]+:|\/\/|#)/i.test(url))
const broken = refs.filter((url) => !url.startsWith('/') || !existsSync(join(dist, decodeURIComponent(url.split(/[?#]/)[0]))))
if (broken.length) {
  throw new Error(`index.html is not built for the root base (npm run build:embedded): ${broken.join(', ')}`)
}

// Apache-2.0, section 4: the license and the notices travel with the files.
copyFileSync('LICENSE', join(dist, 'LICENSE'))
copyFileSync('NOTICE', join(dist, 'NOTICE'))
execFileSync(process.execPath, ['scripts/third-party-licenses.mjs', join(dist, 'THIRD-PARTY-LICENSES')], { stdio: 'inherit' })

// Entries named without a leading ./, so index.html sits at the root of the archive.
const entries = readdirSync(dist).sort()
// COPYFILE_DISABLE: no macOS metadata (._*) entries.
execFileSync('tar', ['-czf', archive, '-C', dist, ...entries], { stdio: 'inherit', env: { ...process.env, COPYFILE_DISABLE: '1' } })

const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex')
writeFileSync(`${archive}.sha256`, `${sha256}  ${archive}\n`)
console.log(`${archive}: ${entries.join(', ')}\nsha256 ${sha256}`)
