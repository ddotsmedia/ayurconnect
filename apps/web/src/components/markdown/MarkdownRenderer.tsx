'use client'

// Kerala-palette markdown renderer for the /resources career-guide pages.
// Uses react-markdown v9 — API notes:
//   - The v8 `inline` prop on `code` was REMOVED in v9. Inline vs block
//     is inferred from parent (block code lives inside <pre>). We detect
//     via the `className` presence (fenced code blocks always get a
//     language-* class from remark) OR the absence of newlines in the
//     children string.
//   - All custom components receive `className` and `children` — extra
//     props like `node` are also passed but we don't need them.

import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'

type Props = { content: string }

const components: Components = {
  h1: ({ children }) => (
    <h1 className="font-serif text-3xl md:text-4xl text-ink mt-8 mb-4 scroll-mt-20">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="font-serif text-2xl md:text-3xl text-ink mt-8 mb-3 scroll-mt-20">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-serif text-xl text-kerala-800 mt-6 mb-2 scroll-mt-20">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="text-gray-800 mb-4 leading-relaxed">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc list-outside ml-5 space-y-1 mb-4 text-gray-800">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal list-outside ml-5 space-y-1 mb-4 text-gray-800">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  // External links open in a new tab with noopener; internal stay same-tab.
  // Kerala green for link color to match the rest of the design system.
  a: ({ href, children }) => {
    const external = typeof href === 'string' && /^https?:/i.test(href)
    return (
      <a
        href={href}
        className="text-kerala-700 hover:text-kerala-900 hover:underline font-semibold"
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    )
  },
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-kerala-700 pl-4 italic text-gray-700 my-4">
      {children}
    </blockquote>
  ),
  // v9-safe inline detection: react-markdown wraps block code inside <pre>,
  // so `code` children coming through with a `className` starting with
  // 'language-' are fenced blocks. Everything else (bare `code` in text)
  // is treated as inline.
  code: ({ className, children }) => {
    const isBlock = typeof className === 'string' && className.startsWith('language-')
    if (isBlock) {
      return (
        <code className="block bg-cream border border-kerala-100 text-ink p-4 rounded-md overflow-x-auto text-sm font-mono my-4">
          {children}
        </code>
      )
    }
    return (
      <code className="bg-gray-100 text-ink px-1.5 py-0.5 rounded text-sm font-mono">
        {children}
      </code>
    )
  },
  table: ({ children }) => (
    <div className="overflow-x-auto my-4">
      <table className="w-full border-collapse border border-gray-200 text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-gray-200 bg-cream px-3 py-2 text-left font-semibold text-ink">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-gray-200 px-3 py-2 text-gray-800">{children}</td>
  ),
  hr: () => <hr className="my-8 border-gray-200" />,
}

export function MarkdownRenderer({ content }: Props) {
  return (
    <article className="max-w-3xl mx-auto px-4 py-10 md:py-14">
      <ReactMarkdown components={components}>{content}</ReactMarkdown>
    </article>
  )
}
