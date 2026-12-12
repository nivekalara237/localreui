import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '../atoms/Icon'

interface DropZoneProps {
  onFiles: (files: File[]) => void
  multiple?: boolean
  accept?: string
  title: string
  hint?: ReactNode
  browseLabel: string
}

/** Drag and drop, or a button for the file picker (keyboard and touch). */
export function DropZone({ onFiles, multiple, accept, title, hint, browseLabel }: DropZoneProps) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const files = Array.from(e.dataTransfer.files)
        if (files.length) onFiles(multiple ? files : files.slice(0, 1))
      }}
      className={`flex flex-col items-center gap-2 border-2 border-dashed px-6 py-8 text-center transition-colors ${
        over ? 'border-ink bg-surface-2' : 'border-line-strong bg-surface'
      }`}
    >
      <Icon name="download" size={24} className="rotate-180 text-subtle" />
      <div className="font-medium">{title}</div>
      {hint && <div className="max-w-md text-xs text-subtle">{hint}</div>}
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="mt-1 border border-line-strong px-3 py-1.5 text-[13px] font-medium hover:border-ink"
      >
        {browseLabel}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        accept={accept}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) onFiles(files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
