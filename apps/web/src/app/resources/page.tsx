import type { Metadata } from 'next'
import Link from 'next/link'
import { Briefcase, BookOpen, FileText, Plane, HelpCircle, ArrowRight } from 'lucide-react'
import { pageMetadata, breadcrumbLd, ldGraph } from '../../lib/seo'

export const metadata: Metadata = pageMetadata({
  path: '/resources',
  title: 'Ayurveda Career Resources — Jobs, Licensing, Visa',
  description: 'Guides for Ayurveda doctors in the UAE: finding jobs, DHA + DOH licensing exams, work-visa and Golden-Visa options, and answers to common career questions.',
  keywords: ['Ayurveda jobs UAE', 'DHA license Ayurveda', 'DOH license Abu Dhabi', 'work visa UAE Ayurveda', 'BAMS UAE'],
})

type Resource = {
  href:        string
  title:       string
  description: string
  Icon:        typeof Briefcase
}

const RESOURCES: Resource[] = [
  {
    href:        '/resources/jobs',
    title:       'Job Finding Guide',
    description: 'Where Ayurveda doctor roles are posted across the UAE — portals, direct-hire employers, salary ranges, and application timing.',
    Icon:        Briefcase,
  },
  {
    href:        '/resources/dha-exam',
    title:       'DHA Exam Preparation',
    description: 'Dubai Health Authority licensing exam for Ayurveda — eligibility, application steps, exam structure, and recommended study resources.',
    Icon:        BookOpen,
  },
  {
    href:        '/resources/doh-licensing',
    title:       'DOH Licensing (Abu Dhabi)',
    description: 'Department of Health Abu Dhabi licensing pathway — dataflow, exam, activation, and Emirate-specific requirements.',
    Icon:        FileText,
  },
  {
    href:        '/resources/visa-immigration',
    title:       'Visa & Immigration',
    description: 'Employment visas, Golden Visa (10-year), family sponsorship, and Emirates ID — the sequence + typical durations.',
    Icon:        Plane,
  },
  {
    href:        '/resources/faq',
    title:       'FAQ',
    description: 'Common questions about starting an Ayurveda career in the UAE — timelines, costs, family relocation, and career progression.',
    Icon:        HelpCircle,
  },
]

const jsonLd = ldGraph(
  breadcrumbLd([
    { name: 'Home',      url: '/' },
    { name: 'Resources', url: '/resources' },
  ]),
)

export default function ResourcesLandingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="bg-hero-green text-white">
        <div className="container mx-auto px-4 py-12 md:py-16 max-w-4xl text-center">
          <p className="text-[10px] uppercase tracking-wider text-white/80 font-semibold mb-3">Career hub</p>
          <h1 className="font-serif text-3xl md:text-5xl leading-tight">
            Ayurveda career in the UAE — practical guides
          </h1>
          <p className="mt-4 text-white/90 max-w-2xl mx-auto">
            Verified, source-cited guides on jobs, licensing (DHA + DOH), work visas, and the sequencing decisions that come up when moving practice to the Gulf.
          </p>
        </div>
      </section>

      <section className="container mx-auto px-4 py-10 md:py-14 max-w-5xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
          {RESOURCES.map(({ href, title, description, Icon }) => (
            <Link
              key={href}
              href={href}
              className="group bg-white border border-kerala-100 rounded-card p-5 md:p-6 shadow-card hover:border-kerala-300 hover:shadow-cardLg transition-all min-h-[44px]"
            >
              <div className="w-10 h-10 rounded-md bg-cream border border-kerala-100 flex items-center justify-center mb-3">
                <Icon className="w-5 h-5 text-kerala-700" />
              </div>
              <h2 className="font-serif text-xl text-ink group-hover:text-kerala-800">{title}</h2>
              <p className="text-sm text-gray-700 mt-2 leading-relaxed">{description}</p>
              <p className="text-xs font-semibold text-kerala-700 mt-3 inline-flex items-center gap-1">
                Read guide <ArrowRight className="w-3 h-3" />
              </p>
            </Link>
          ))}
        </div>

        <aside className="mt-8 bg-cream border border-kerala-100 rounded-card p-4 md:p-5 text-sm text-gray-800">
          <p className="font-semibold text-ink mb-1">A note on accuracy</p>
          <p className="text-xs leading-relaxed">
            Licensing fees, visa quotas, and specific exam rules change on short notice at DHA / DOH / MOHAP.
            Each guide is dated at the top; always cross-check the official authority site linked inside the
            guide before submitting an application. AyurConnect is not a legal advisory.
          </p>
        </aside>
      </section>
    </>
  )
}
