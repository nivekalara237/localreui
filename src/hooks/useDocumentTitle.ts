import { useEffect } from 'react'

const APP = 'Local Registry'

/** Tab title, read first by screen readers on each page: "bridge v1.4.2 · Local Registry". */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP}` : APP
  }, [title])
}
