import { CopyButton } from './CopyButton'

interface CodeBlockProps {
  code: string
  title?: string
}

export function CodeBlock({ code, title }: CodeBlockProps) {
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
          <code>{code}</code>
        </pre>
        {!title && (
          <div className="absolute right-1 top-1">
            <CopyButton text={code} />
          </div>
        )}
      </div>
    </div>
  )
}
