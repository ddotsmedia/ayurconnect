import type { Metadata } from 'next'
import Link from 'next/link'
import { GradientHero } from '@ayurconnect/ui'
import { CheckCircle2, ArrowRight } from 'lucide-react'

// Landing page for the /fees URL discovered via GSC 404 reports (2026-07-25).
// AyurConnect itself charges nothing to visitors — the confusion is that
// listed doctors + hospitals set their own consultation + treatment fees
// directly with the patient. This page clarifies that and points to the
// right places to book / enquire.

export const metadata: Metadata = {
  title: 'Fees & Pricing | AyurConnect — Kerala Ayurveda Directory',
  description: 'AyurConnect is a free platform. There is no subscription, no listing fee, no commission. Doctors and hospitals set their own consultation and treatment fees, which you discuss directly with them.',
  alternates: { canonical: '/fees' },
  openGraph: {
    title: 'Fees & Pricing | AyurConnect',
    description: 'AyurConnect is a free platform. Doctors and hospitals set their own fees directly with patients.',
    url: '/fees',
    type: 'website',
  },
}

const POINTS = [
  { title: 'Free for visitors', detail: 'Browse doctors, hospitals, treatment guides, herbal monographs, and articles at no cost. No sign-up required to search.' },
  { title: 'Free for doctors + hospitals', detail: 'Listing a verified doctor or hospital on AyurConnect costs nothing. No subscription, no listing fee, no commission on bookings.' },
  { title: 'Fees are set by the practitioner', detail: 'Consultation and treatment fees are decided by the doctor or hospital directly. Ask them via the WhatsApp / phone contact on the profile, or through the enquiry form.' },
  { title: 'No pricing on treatment pages', detail: 'Because fees vary widely by practitioner, region, package length, and residential vs OPD, we do not publish a single "price" for any treatment.' },
]

export default function FeesPage() {
  return (
    <>
      <GradientHero>
        <div className="max-w-3xl mx-auto text-center py-16 px-4">
          <h1 className="text-4xl md:text-5xl font-serif text-white">Fees &amp; pricing</h1>
          <p className="mt-4 text-white/85 text-base md:text-lg">
            AyurConnect is a free platform. Doctors and hospitals set their own fees directly with patients.
          </p>
        </div>
      </GradientHero>

      <div className="container mx-auto px-4 py-10 max-w-3xl">
        <ul className="space-y-4">
          {POINTS.map((p) => (
            <li key={p.title} className="bg-white border border-gray-100 rounded-card p-5 shadow-card flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-kerala-700 flex-shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-ink">{p.title}</h2>
                <p className="mt-1 text-sm text-gray-700 leading-relaxed">{p.detail}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-10 space-y-3">
          <h3 className="text-lg font-serif text-ink">How to get a quote</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link href="/doctors" className="flex items-center justify-between bg-cream border border-kerala-100 rounded-card p-4 hover:border-kerala-300 transition-colors">
              <span className="text-sm font-semibold text-ink">Message a verified doctor</span>
              <ArrowRight className="w-4 h-4 text-kerala-700" />
            </Link>
            <Link href="/hospitals" className="flex items-center justify-between bg-cream border border-kerala-100 rounded-card p-4 hover:border-kerala-300 transition-colors">
              <span className="text-sm font-semibold text-ink">Enquire at a Panchakarma centre</span>
              <ArrowRight className="w-4 h-4 text-kerala-700" />
            </Link>
            <Link href="/online-consultation" className="flex items-center justify-between bg-cream border border-kerala-100 rounded-card p-4 hover:border-kerala-300 transition-colors">
              <span className="text-sm font-semibold text-ink">Online consultation options</span>
              <ArrowRight className="w-4 h-4 text-kerala-700" />
            </Link>
            <Link href="/contact" className="flex items-center justify-between bg-cream border border-kerala-100 rounded-card p-4 hover:border-kerala-300 transition-colors">
              <span className="text-sm font-semibold text-ink">Contact the AyurConnect team</span>
              <ArrowRight className="w-4 h-4 text-kerala-700" />
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
