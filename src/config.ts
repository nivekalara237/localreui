export const useMock = import.meta.env.VITE_USE_MOCK === 'true'

/** Prefix of the interface, without trailing slash: `/ui` (Vite `base`). */
export const basePath = import.meta.env.BASE_URL.replace(/\/+$/, '')

/** A file of `public/`, under the prefix. */
export const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`

/** Shows the publish wizard (/publish). Off by default: consumers never see it. */
export const publishEnabled = import.meta.env.VITE_ENABLE_PUBLISH === 'true'

/** Base of the API as seen by the browser: `/api` (dev proxy or reverse proxy) or the registry origin. */
export const apiBase: string = (import.meta.env.VITE_API_BASE ?? '/api').replace(/\/+$/, '')

/** Public origin of the registry, used to write absolute URLs in copied commands. */
const publicBase: string | undefined = import.meta.env.VITE_PUBLIC_URL?.replace(/\/+$/, '')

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

/** Absolute URL for a command copied into a terminal (curl, cosign). */
export function absoluteUrl(url: string): string {
  if (isAbsolute(url)) return url
  if (publicBase) return publicBase + (url.startsWith('/') ? url : `/${url}`)
  return new URL(resolveUrl(url), window.location.origin).toString()
}

export const links = {
  docs: import.meta.env.VITE_DOCS_URL ?? 'https://local-registry.nivekaa.com',
  api: import.meta.env.VITE_API_URL ?? `${apiBase}/products`,
  github: import.meta.env.VITE_GITHUB_URL ?? 'https://github.com/nivekalara237/local-registry',
}
