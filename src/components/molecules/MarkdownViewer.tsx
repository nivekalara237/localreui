import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { fenceLanguage } from '@/lib/highlight'
import { safeHttpUrl } from '@/lib/links'
import { CodeBlock } from './CodeBlock'

/**
 * Markdown written by publishers (rule 10): raw HTML is dropped, only http/https links open,
 * and images are not loaded (a remote image would reveal who reads the page): their alt text shows instead.
 */
export function MarkdownViewer({ source }: { source: string }) {
  return (
    <div className="markdown min-w-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url) => safeHttpUrl(url) ?? ''}
        components={{
          h1: ({ children }) => <h2 className="mb-3 mt-6 border-b border-line pb-2 text-lg font-semibold first:mt-0">{children}</h2>,
          h2: ({ children }) => <h3 className="mb-2 mt-6 text-base font-semibold first:mt-0">{children}</h3>,
          h3: ({ children }) => <h4 className="mb-2 mt-5 text-sm font-semibold first:mt-0">{children}</h4>,
          p: ({ children }) => <p className="my-3 leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="my-3 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-3 list-decimal space-y-1 pl-5">{children}</ol>,
          blockquote: ({ children }) => <blockquote className="my-3 border-l-4 border-line-strong pl-4 text-muted">{children}</blockquote>,
          a: ({ href, children }) =>
            href ? (
              <a href={href} className="text-accent-ink underline underline-offset-2" target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          img: ({ alt }) => (alt ? <span className="text-muted">[{alt}]</span> : null),
          pre: ({ children }) => <div className="my-3">{children}</div>,
          code: ({ className, children }) => {
            const text = String(children).replace(/\n$/, '')
            if (className || text.includes('\n')) return <CodeBlock code={text} language={fenceLanguage(className)} auto />
            return <code className="bg-surface-2 px-1 py-0.5 font-mono text-[12.5px]">{children}</code>
          },
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto border border-line">
              <table className="w-full text-left text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-line bg-surface-2 px-3 py-2 font-medium">{children}</th>,
          td: ({ children }) => <td className="border-b border-line px-3 py-2">{children}</td>,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
