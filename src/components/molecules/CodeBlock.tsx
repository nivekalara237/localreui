import { useEffect, useState, type ReactNode } from 'react'
import { CopyButton } from './CopyButton'

interface CodeBlockProps {
  code: string
  title?: string
  /** Language to highlight (`bash`, `yaml`…). */
  language?: string
  /** Without `language`: guess among shell, PowerShell, YAML, JSON and SQL. */
  auto?: boolean
}

/** Highlighted rendering, loaded on first use: the grammars stay out of the main bundle. */
function useHighlighted(code: string, language?: string, auto?: boolean): ReactNode | null {
  const [content, setContent] = useState<ReactNode | null>(null)
  useEffect(() => {
    setContent(null)
    if (!language && !auto) return
    let active = true
    Promise.all([import('@/lib/highlight'), import('hast-util-to-jsx-runtime'), import('react/jsx-runtime')]).then(
      ([{ highlight }, { toJsxRuntime }, { Fragment, jsx, jsxs }]) => {
        const tree = highlight(code, language)
        if (active && tree) setContent(toJsxRuntime(tree, { Fragment, jsx, jsxs }))
      },
      () => undefined, // plain text stays shown
    )
    return () => {
      active = false
    }
  }, [code, language, auto])
  return content
}

export function CodeBlock({ code, title, language, auto }: CodeBlockProps) {
  const highlighted = useHighlighted(code, language, auto)
  const label = language && language !== 'text' ? language : undefined

  return (
    <div className="border border-line bg-surface-2">
      {title && (
        <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
          <span className="text-xs font-medium text-muted">{title}</span>
          <CopyButton text={code} />
        </div>
      )}
      <div className="relative">
        <pre className={`overflow-x-auto py-2.5 pl-3 font-mono text-[12.5px] leading-relaxed ${title ? 'pr-3' : 'pr-11'}`}>
          <code className="hljs">{highlighted ?? code}</code>
        </pre>
        {!title && (
          <div className="absolute right-1 top-1 flex items-center gap-1">
            {label && <span className="font-mono text-[10px] uppercase tracking-wide text-subtle">{label}</span>}
            <CopyButton text={code} />
          </div>
        )}
      </div>
    </div>
  )
}
