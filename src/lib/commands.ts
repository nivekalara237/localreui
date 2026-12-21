import type { Artifact } from '@/api/types'
import { getSnapshot } from '@/auth/session'
import { absoluteUrl } from '@/config'
import type { MessageKey } from '@/i18n'

export interface Step {
  title: MessageKey
  code: string
}

const lastSegment = (url: string) => url.split('/').pop() ?? url

/** Quotes a value for the shell of the system: POSIX sh, or PowerShell on Windows. */
const quote = (value: string, windows: boolean) => (windows ? `'${value.replace(/'/g, "''")}'` : `'${value.replace(/'/g, `'\\''`)}'`)

/**
 * curl options that send the read credentials of the session, without the secret:
 * `-u <user>` makes curl ask for the password; a token is read from LOCAL_REGISTRY_TOKEN.
 * Empty while reads are public (no session).
 */
export function curlAuthOptions(os: string | null): string {
  const identity = getSnapshot().identity
  if (!identity) return ''
  const windows = os === 'windows'
  if (identity.method === 'basic') return ` -u ${quote(identity.name, windows)}`
  const variable = windows ? '$env:LOCAL_REGISTRY_TOKEN' : '$LOCAL_REGISTRY_TOKEN'
  return ` -H "Authorization: Bearer ${variable}"`
}

/** Downloads one file with curl, keeping its name (-O), with the session's credentials if any. */
export function curlDownload(url: string, os: string | null): string {
  return `${os === 'windows' ? 'curl.exe' : 'curl'} -fSLO${curlAuthOptions(os)} "${absoluteUrl(url)}"`
}

function checksumCommand(a: Artifact): string {
  if (a.os === 'windows') {
    return `if ((Get-FileHash .\\${a.name} -Algorithm SHA256).Hash -ieq "${a.sha256}") { "OK" } else { "FAILED" }`
  }
  const tool = a.os === 'darwin' ? 'shasum -a 256' : 'sha256sum'
  return `echo "${a.sha256}  ${a.name}" | ${tool} -c -`
}

function signatureCommand(a: Artifact, signature: string): string {
  const win = a.os === 'windows'
  const curl = win ? 'curl.exe' : 'curl'
  const cosign = win ? 'cosign.exe' : 'cosign'
  const identity = win ? '$env:SIGNER_IDENTITY' : '"$SIGNER_IDENTITY"'
  const issuer = win ? '$env:SIGNER_ISSUER' : '"$SIGNER_ISSUER"'
  return [
    `${curl} -fsSLO${curlAuthOptions(a.os)} "${absoluteUrl(signature)}"`,
    [
      `${cosign} verify-blob --bundle ${lastSegment(signature)}`,
      `--certificate-identity ${identity}`,
      `--certificate-oidc-issuer ${issuer}`,
      a.name,
    ].join(win ? ' `\n  ' : ' \\\n  '),
  ].join('\n')
}

function installCommand(product: string, a: Artifact): string | null {
  switch (a.format) {
    case 'tar.gz':
    case 'tgz':
      return `tar xzf ${a.name}\nsudo install -m 0755 ${product} /usr/local/bin/${product}`
    case 'zip':
      return a.os === 'windows'
        ? `Expand-Archive -Path .\\${a.name} -DestinationPath "$env:LOCALAPPDATA\\Programs\\${product}"`
        : `unzip ${a.name} -d ${product}`
    case 'deb':
      return `sudo dpkg -i ${a.name}`
    case 'rpm':
      return `sudo rpm -i ${a.name}`
    case 'apk':
      return `sudo apk add --allow-untrusted ${a.name}`
    default:
      return null
  }
}

export function curlCommand(a: Artifact): string {
  return `${a.os === 'windows' ? 'curl.exe' : 'curl'} -fsSLO${curlAuthOptions(a.os)} "${absoluteUrl(a.url)}"`
}

export function buildSteps(product: string, a: Artifact): Step[] {
  const steps: Step[] = [
    { title: 'step.download', code: curlCommand(a) },
    { title: 'step.checksum', code: checksumCommand(a) },
  ]
  if (a.signature) steps.push({ title: 'step.signature', code: signatureCommand(a, a.signature) })
  const install = installCommand(product, a)
  if (install) steps.push({ title: 'step.install', code: install })
  return steps
}
