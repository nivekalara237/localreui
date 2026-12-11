export const useMock = import.meta.env.VITE_USE_MOCK === 'true'
export const apiBase: string = import.meta.env.VITE_REGISTRY_URL ?? '/api'
export const publicUrl: string = import.meta.env.VITE_PUBLIC_URL ?? window.location.origin
export const links = {
  docs: import.meta.env.VITE_DOCS_URL ?? 'https://local-registry.nivekaa.com',
  api: import.meta.env.VITE_API_URL ?? `${apiBase}/products`,
  github: import.meta.env.VITE_GITHUB_URL ?? 'https://github.com/nivekalara237/local-registry',
}
