import { useEffect, useRef, useState, type ReactNode } from 'react'
import { registry } from '@/api/client'
import { UnauthorizedError } from '@/api/errors'
import { useAuth } from '@/auth/context'
import { usesCookieSession } from '@/auth/session'
import { resolveUrl } from '@/config'
import { curlDownload } from '@/lib/commands'
import { useI18n } from '@/i18n'
import { AnchorButton, Button } from '../atoms/Button'
import { CodeBlock } from './CodeBlock'

/**
 * Above this size a protected file is not fetched into the browser's memory (a Blob holds the whole
 * file): the user gets a curl command instead.
 */
export const BLOB_DOWNLOAD_LIMIT = 512 * 1024 * 1024

interface DownloadTarget {
  /** URL of the file as release.json gives it. */
  url: string
  /** Size in bytes, when known: decides between the browser and curl. Attachments (SBOM…) are small. */
  bytes?: number
  /** System of the file, for the curl command (curl.exe and PowerShell on Windows). */
  os?: string | null
}

type Dialog = { kind: 'curl' } | { kind: 'failed'; detail: string }

const fileNameOf = (url: string) => decodeURIComponent(new URL(url, window.location.href).pathname.split('/').pop() || 'download')

/** Hands a Blob to the browser as a file to save, then frees it. */
function saveBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

/**
 * Public reads, or a cookie session: a plain link (the browser sends the cookie with it). Logged in
 * with a header: a link cannot send the Authorization header, so the file is fetched with it and saved
 * from a Blob, or, when too large, a curl command is shown.
 */
function useDownload({ url, bytes, os = null }: DownloadTarget) {
  const { identity } = useAuth()
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const href = resolveUrl(url)

  async function start() {
    if (bytes !== undefined && bytes > BLOB_DOWNLOAD_LIMIT) return setDialog({ kind: 'curl' })
    setBusy(true)
    try {
      saveBlob(await registry.getBlob(url), fileNameOf(href))
    } catch (error) {
      // A 401 ends the session: the login screen takes over, nothing to show here.
      if (!(error instanceof UnauthorizedError))
        setDialog({ kind: 'failed', detail: error instanceof Error ? error.message : String(error) })
    } finally {
      setBusy(false)
    }
  }

  const dialogNode = dialog && (
    <DownloadDialog
      dialog={dialog}
      command={curlDownload(url, os)}
      windows={os === 'windows'}
      bytes={bytes}
      onClose={() => setDialog(null)}
    />
  )
  return { protectedRead: Boolean(identity) && !usesCookieSession(), href, busy, start, dialogNode }
}

interface DownloadDialogProps {
  dialog: Dialog
  command: string
  windows: boolean
  bytes?: number
  onClose: () => void
}

function DownloadDialog({ dialog, command, windows, bytes, onClose }: DownloadDialogProps) {
  const { t, formatSize } = useI18n()
  const { identity } = useAuth()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="download-dialog-title"
      className="m-auto w-[min(40rem,calc(100vw-2rem))] border border-line-strong bg-surface p-0 text-ink shadow-lg backdrop:bg-black/40"
    >
      <div className="space-y-4 p-5">
        <h2 id="download-dialog-title" className="text-base font-semibold">
          {dialog.kind === 'curl' ? t('download.curlTitle') : t('download.failedTitle')}
        </h2>
        {dialog.kind === 'curl' ? (
          <>
            <p className="text-sm text-muted">{t('download.curlText', { size: bytes === undefined ? '' : formatSize(bytes) })}</p>
            <CodeBlock code={command} language={windows ? 'powershell' : 'bash'} />
            <p className="text-xs text-subtle">{identity?.method === 'basic' ? t('download.curlBasic') : t('download.curlBearer')}</p>
          </>
        ) : (
          <p className="text-sm text-muted">{t('download.failedText', { detail: dialog.detail })}</p>
        )}
        <form method="dialog" className="flex justify-end">
          <Button type="submit" variant="solid">
            {t('download.close')}
          </Button>
        </form>
      </div>
    </dialog>
  )
}

type ButtonLook = Pick<Parameters<typeof Button>[0], 'variant' | 'size' | 'icon' | 'iconOnly' | 'className' | 'aria-label'>

/** A download button: a link for public reads, a fetch with the credentials once logged in. */
export function DownloadButton({ url, bytes, os, children, ...look }: DownloadTarget & ButtonLook & { children?: ReactNode }) {
  const { t } = useI18n()
  const { protectedRead, href, busy, start, dialogNode } = useDownload({ url, bytes, os })
  if (!protectedRead)
    return (
      <AnchorButton href={href} download {...look}>
        {children}
      </AnchorButton>
    )
  return (
    <>
      <Button {...look} onClick={start} disabled={busy} aria-busy={busy} title={busy ? t('download.busy') : undefined}>
        {children}
      </Button>
      {dialogNode}
    </>
  )
}

/** A download as an underlined text link (SBOM, signature, certificate). */
export function DownloadText({ url, className, children }: DownloadTarget & { className: string; children: ReactNode }) {
  const { protectedRead, href, busy, start, dialogNode } = useDownload({ url })
  if (!protectedRead)
    return (
      <a href={href} download className={className}>
        {children}
      </a>
    )
  return (
    <>
      <button type="button" onClick={start} disabled={busy} aria-busy={busy} className={className}>
        {children}
      </button>
      {dialogNode}
    </>
  )
}
