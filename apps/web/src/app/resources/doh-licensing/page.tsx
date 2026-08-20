import type { Metadata } from 'next'
import Link from 'next/link'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ArrowLeft } from 'lucide-react'
import { MarkdownRenderer } from '../../../components/markdown/MarkdownRenderer'
import { pageMetadata, breadcrumbLd, ldGraph } from '../../../lib/seo'

const contentPath = join(process.cwd(), 'src/app/resources/doh-licensing/content.md')
const CONTENT = readFileSync(contentPath, 'utf-8')

export const metadata: Metadata = pageMetadata({
  path: '/resources/doh-licensing',
  title: 'DOH Licensing — Ayurveda Doctors (Abu Dhabi)',
  description: 'Department of Health Abu Dhabi licensing pathway for Ayurveda practitioners: dataflow, exam, activation, and Emirate-specific requirements.',
  keywords: ['DOH license Ayurveda', 'DOH Abu Dhabi', 'Ayurveda license UAE'],
  type: 'article',
})

const jsonLd = ldGraph(
  breadcrumbLd([
    { name: 'Home',            url: '/' },
    { name: 'Resources',       url: '/resources' },
    { name: 'DOH Licensing',   url: '/resources/doh-licensing' },
  ]),
)

export default function DohResourcePage() {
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
