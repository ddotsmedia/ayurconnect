import type { Metadata } from 'next'
import Link from 'next/link'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ArrowLeft } from 'lucide-react'
import { MarkdownRenderer } from '../../../components/markdown/MarkdownRenderer'
import { pageMetadata, breadcrumbLd, faqLd, ldGraph } from '../../../lib/seo'

const contentPath = join(process.cwd(), 'src/app/resources/faq/content.md')
const CONTENT = readFileSync(contentPath, 'utf-8')

// Parse Q&A pairs from the markdown source. Content convention is:
//   **Q: <question>**    (bold line)
//   A: <answer>          (next non-empty line)
// Anything not matching that shape (section headings, footers, notes) is
// ignored. Result feeds faqLd() for FAQPage schema — Google's rich-result
// carousel eligibility. If parsing yields zero pairs (e.g. content rewrite
// changes the format), we omit the faq node from the graph rather than
// emit an empty FAQPage that would fail Rich Results validation.
function extractFaqPairs(md: string): Array<{ q: string; a: string }> {
  const lines = md.split('\n')
  const pairs: Array<{ q: string; a: string }> = []
  const qRe = /^\*\*Q:\s*(.+?)\*\*\s*$/
  const aRe = /^A:\s*(.+?)\s*$/
  for (let i = 0; i < lines.length; i++) {
    const qMatch = qRe.exec(lines[i])
    if (!qMatch) continue
    // Scan forward past blank lines for the first A-line. Skip if the
    // next non-blank line isn't an answer (malformed pair).
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j]
      if (line.trim() === '') continue
      const aMatch = aRe.exec(line)
      if (aMatch) {
        const q = qMatch[1].trim()
        const a = aMatch[1].trim()
        if (q && a) pairs.push({ q, a })
      }
      break
    }
  }
  return pairs
}

const FAQ_PAIRS = extractFaqPairs(CONTENT)

export const metadata: Metadata = pageMetadata({
  path: '/resources/faq',
  title: 'FAQ — Ayurveda Career in the UAE',
  description: 'Common questions about starting an Ayurveda career in the UAE — timelines, costs, family relocation, career progression.',
  keywords: ['Ayurveda UAE FAQ', 'BAMS Gulf career', 'DHA DOH questions'],
  type: 'article',
})

const jsonLd = ldGraph(
  breadcrumbLd([
    { name: 'Home',       url: '/' },
    { name: 'Resources',  url: '/resources' },
    { name: 'FAQ',        url: '/resources/faq' },
  ]),
  // Skip the FAQPage node entirely when parsing yields zero pairs — an
  // empty mainEntity array fails Google's Rich Results validation and
  // would flag the page in Search Console.
  ...(FAQ_PAIRS.length > 0 ? [faqLd(FAQ_PAIRS)] : []),
)

export default function FaqResourcePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="container mx-auto px-4 pt-6 max-w-3xl">
        <Link href="/resources" className="inline-flex items-center gap-1 text-xs text-kerala-700 hover:text-kerala-900 font-semibold">
          <ArrowLeft className="w-3 h-3" /> All resources
        </Link>
      </div>
      <MarkdownRenderer content={CONTENT} />
    </>
  )
}
