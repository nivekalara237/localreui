/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_MOCK?: string
  readonly VITE_BASE_PATH?: string
  readonly VITE_ENABLE_PUBLISH?: string
  readonly VITE_API_BASE?: string
  readonly VITE_PUBLIC_URL?: string
  readonly VITE_DOCS_URL?: string
  readonly VITE_API_URL?: string
  readonly VITE_GITHUB_URL?: string
}
