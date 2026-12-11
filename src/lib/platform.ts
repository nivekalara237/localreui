import { useEffect, useState } from 'react'
import type { Artifact } from '@/api/types'

/** The user's system, in the names artifacts use (GoReleaser: `linux`, `darwin`, `windows`; `amd64`, `arm64`…). */
export interface UserPlatform {
  os: 'linux' | 'darwin' | 'windows' | null
  /** `null` when the browser does not tell (Safari, Firefox, and every browser on macOS). */
  arch: string | null
}

interface UADataValues {
  architecture?: string
  bitness?: string
}
interface UAData {
  platform?: string
  getHighEntropyValues?: (hints: string[]) => Promise<UADataValues>
}

const uaData = (): UAData | undefined => (navigator as Navigator & { userAgentData?: UAData }).userAgentData

function detectOs(): UserPlatform['os'] {
  const text = `${uaData()?.platform ?? ''} ${navigator.platform ?? ''} ${navigator.userAgent}`.toLowerCase()
  if (/android|iphone|ipad|ipod/.test(text)) return null
  if (text.includes('win')) return 'windows'
  if (text.includes('mac')) return 'darwin'
  if (text.includes('linux') || text.includes('x11')) return 'linux'
  return null
}

function archFromHints({ architecture, bitness }: UADataValues): string | null {
  if (architecture === 'arm') return bitness === '32' ? 'armv7' : 'arm64'
  if (architecture === 'x86') return bitness === '32' ? '386' : 'amd64'
  return null
}

function archFromUserAgent(os: UserPlatform['os']): string | null {
  const ua = navigator.userAgent.toLowerCase()
  if (/aarch64|arm64/.test(ua)) return 'arm64'
  // Browsers on Apple Silicon still announce "Intel Mac": the arch is unknown on macOS.
  if (os !== 'darwin' && /x86_64|x64|win64|wow64|amd64/.test(ua)) return 'amd64'
  return null
}

/** Normalizes the arch names of the various build tools. */
export function normalizeArch(arch: string | null): string | null {
  if (!arch) return null
  const a = arch.toLowerCase()
  if (a === 'x86_64' || a === 'x64') return 'amd64'
  if (a === 'aarch64') return 'arm64'
  if (a === 'i386' || a === 'x86') return '386'
  return a
}

let cached: Promise<UserPlatform> | undefined

export function detectPlatform(): Promise<UserPlatform> {
  cached ??= (async () => {
    const os = detectOs()
    let arch = archFromUserAgent(os)
    try {
      const hints = await uaData()?.getHighEntropyValues?.(['architecture', 'bitness'])
      if (hints) arch = archFromHints(hints) ?? arch
    } catch {
      /* not allowed: keep the guess */
    }
    return { os, arch }
  })()
  return cached
}

export function usePlatform(): UserPlatform | null {
  const [platform, setPlatform] = useState<UserPlatform | null>(null)
  useEffect(() => {
    let active = true
    detectPlatform().then((p) => active && setPlatform(p))
    return () => {
      active = false
    }
  }, [])
  return platform
}

// An archive or a binary works everywhere on its system; a package needs the right distribution.
const kindRank: Record<string, number> = { archive: 0, binary: 1, package: 2 }

/**
 * The files to suggest first for this system: one per arch, the best kind first.
 * With a known arch, only that arch; with an unknown one, every arch of the system, to choose from.
 * Files without a system (SQL, documents) are never suggested: they are listed normally.
 */
export function recommend(artifacts: Artifact[], platform: UserPlatform | null): Artifact[] {
  if (!platform?.os) return []
  const candidates = artifacts
    .filter((a) => a.os === platform.os && a.kind in kindRank)
    .filter((a) => !platform.arch || normalizeArch(a.arch) === platform.arch || a.arch === null)
    .sort((a, b) => kindRank[a.kind] - kindRank[b.kind])
  const byArch = new Map<string, Artifact>()
  for (const a of candidates) {
    const key = normalizeArch(a.arch) ?? 'any'
    if (!byArch.has(key)) byArch.set(key, a)
  }
  return [...byArch.values()]
}
