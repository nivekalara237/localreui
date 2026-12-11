import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CodeBlock } from './CodeBlock'

export function MarkdownViewer({ source }: { source: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h1 className="mb-3 mt-6 border-b border-line pb-2 text-xl font-semibold first:mt-0">{children}</h1>,
          h2: ({ children }) => <h2 className="mb-2 mt-6 border-b border-line pb-1.5 text-base font-semibold">{children}</h2>,
          h3: ({ children }) => <h3 className="mb-2 mt-5 text-sm font-semibold">{children}</h3>,
          p: ({ children }) => <p className="my-3 leading-relaxed text-muted">{children}</p>,
          ul: ({ children }) => <ul className="my-3 list-disc space-y-1 pl-5 text-muted">{children}</ul>,
          ol: ({ children }) => <ol className="my-3 list-decimal space-y-1 pl-5 text-muted">{children}</ol>,
          a: ({ href, children }) => (
            <a href={href} className="text-accent-ink underline underline-offset-2" target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const text = String(children).replace(/\n$/, '')
            if (className || text.includes('\n')) return <CodeBlock code={text} />
            return <code className="bg-surface-2 px-1 py-0.5 font-mono text-[12.5px] text-ink">{children}</code>
          },
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto border border-line">
              <table className="w-full text-left text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-line bg-surface-2 px-3 py-2 font-medium">{children}</th>,
          td: ({ children }) => <td className="border-b border-line px-3 py-2 text-muted">{children}</td>,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
