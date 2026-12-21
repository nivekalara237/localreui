export const useMock = import.meta.env.VITE_USE_MOCK === 'true'

/** Prefix of the interface, without trailing slash: `/ui` (Vite `base`). */
export const basePath = import.meta.env.BASE_URL.replace(/\/+$/, '')

/** A file of `public/`, under the prefix. */
export const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`

/** Shows the publish wizard (/publish). Off by default: consumers never see it. */
export const publishEnabled = import.meta.env.VITE_ENABLE_PUBLISH === 'true'

const trimSlash = (url: string) => url.replace(/\/+$/, '')

/**
 * Base of the API as seen by the browser: `/api` (dev proxy or reverse proxy) or the registry origin.
 * Set at build time, then replaced at startup by `apiUrl` of `config.json` when the server of the
 * interface provides one (interface embedded in Local Registry).
 */
export let apiBase: string = trimSlash(import.meta.env.VITE_API_BASE ?? '/api')

/** An origin (`https://registry.corp.example`) or a path from the root (`/api`); nothing else. */
const isApiBase = (value: unknown): value is string =>
  typeof value === 'string' && (/^https?:\/\/[^/]/i.test(value) || /^\/(?!\/)/.test(value))

/**
 * Reads `config.json` next to `index.html`, before the first call to the API.
 * Absent (standalone image, dev server) or invalid: the build-time base stays.
 */
export async function loadRuntimeConfig(): Promise<void> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store', headers: { Accept: 'application/json' } })
    if (!response.ok) return
    const config = (await response.json()) as { apiUrl?: unknown }
    if (isApiBase(config.apiUrl)) apiBase = trimSlash(config.apiUrl)
  } catch {
    /* no config.json, or an HTML page in its place (fallback of a single-page server) */
  }
}

/** Public origin of the registry, used to write absolute URLs in copied commands. */
const publicBase: string | undefined = import.meta.env.VITE_PUBLIC_URL && trimSlash(import.meta.env.VITE_PUBLIC_URL)

const isAbsolute = (url: string) => /^https?:\/\//i.test(url)

/**
 * Turns a URL sent by the server into a URL the browser can open.
 * The server sends absolute URLs with `--public-url`, and paths from its root otherwise:
 * those paths are served under `apiBase`, not under the origin of the interface.
 */
export function resolveUrl(url: string): string {
  if (isAbsolute(url)) return url
  return apiBase + (url.startsWith('/') ? url : `/${url}`)
}

/**
 * True when `url` (already resolved) points at the registry: the origin of the API, or the public
 * origin of the registry. The read credentials are sent there only, never to another host.
 */
export function isRegistryUrl(url: string): boolean {
  try {
    const origin = new URL(url, window.location.href).origin
    const registryOrigins = [new URL(apiBase, window.location.href).origin]
    if (publicBase) registryOrigins.push(new URL(publicBase).origin)
    return registryOrigins.includes(origin)
  } catch {
    return false
  }
}

/** Absolute URL for a command copied into a terminal (curl, cosign). */
export function absoluteUrl(url: string): string {
  if (isAbsolute(url)) return url
  if (publicBase) return publicBase + (url.startsWith('/') ? url : `/${url}`)
  return new URL(resolveUrl(url), window.location.origin).toString()
}

export const links = {
  docs: import.meta.env.VITE_DOCS_URL ?? 'https://docs.localregistry.dev',
  // A getter: apiBase is only known once config.json is read.
  get api() {
    return import.meta.env.VITE_API_URL ?? `${apiBase}/products`
  },
  github: import.meta.env.VITE_GITHUB_URL ?? 'https://github.com/nivekalara237/local-registry',
}
