import type { Metadata } from 'next'
import Link from 'next/link'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ArrowLeft } from 'lucide-react'
import { MarkdownRenderer } from '../../../components/markdown/MarkdownRenderer'
import { pageMetadata, breadcrumbLd, ldGraph } from '../../../lib/seo'

// content.md is read once at module scope (build/first-request time) and
// cached in the outer const, not re-read per render. Files live inside src/
// so they're bundled with the deployment.
const contentPath = join(process.cwd(), 'src/app/resources/jobs/content.md')
const CONTENT = readFileSync(contentPath, 'utf-8')

export const metadata: Metadata = pageMetadata({
  path: '/resources/jobs',
  title: 'Finding Ayurveda Jobs in the UAE — Guide',
  description: 'Where Ayurveda doctor positions are posted across UAE — job portals, direct-hire employers, salary ranges, and application strategy.',
  keywords: ['Ayurveda jobs UAE', 'BAMS jobs Dubai', 'Ayurveda doctor salary UAE'],
  type: 'article',
})

const jsonLd = ldGraph(
  breadcrumbLd([
    { name: 'Home',          url: '/' },
    { name: 'Resources',     url: '/resources' },
    { name: 'Job Finding',   url: '/resources/jobs' },
  ]),
)

export default function JobsResourcePage() {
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
