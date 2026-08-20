import type { Metadata } from 'next'
import Link from 'next/link'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ArrowLeft } from 'lucide-react'
import { MarkdownRenderer } from '../../../components/markdown/MarkdownRenderer'
import { pageMetadata, breadcrumbLd, ldGraph } from '../../../lib/seo'

const contentPath = join(process.cwd(), 'src/app/resources/dha-exam/content.md')
const CONTENT = readFileSync(contentPath, 'utf-8')

export const metadata: Metadata = pageMetadata({
  path: '/resources/dha-exam',
  title: 'DHA Exam Preparation — Ayurveda Doctors (Dubai)',
  description: 'Dubai Health Authority licensing exam for Ayurveda practitioners: eligibility, dataflow, exam structure, prep resources, and typical timelines.',
  keywords: ['DHA exam Ayurveda', 'DHA license Dubai', 'BAMS DHA'],
  type: 'article',
})

const jsonLd = ldGraph(
  breadcrumbLd([
    { name: 'Home',       url: '/' },
    { name: 'Resources',  url: '/resources' },
    { name: 'DHA Exam',   url: '/resources/dha-exam' },
  ]),
)

export default function DhaResourcePage() {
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
