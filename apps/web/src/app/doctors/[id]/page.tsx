import Link from 'next/link'
import Image from 'next/image'
import { notFound, redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { LEGACY_DOCTOR_SLUGS, LEGACY_SLUG_TO_SEED_ID } from './_legacy-slugs'
import { BookingCard } from '../../../components/doctor/BookingCard'
import { ReportListing } from '../../../components/report-listing'
import { DoctorCard, type DoctorCardData } from '@ayurconnect/ui'
import { SocialLinksDisplay } from '../../../components/social-links'
import { FeaturedArticlesDisplay, FeaturedPostsDisplay, type FeaturedArticle, type FeaturedPost } from '../../../components/featured-content'
import {
  ShieldCheck, MapPin, Star, Languages, Calendar, Award, Stethoscope,
  Users, Mail, Phone, Share2, ArrowRight,
} from 'lucide-react'
import { API_INTERNAL as API } from '../../../lib/server-fetch'
import { physicianLd, breadcrumbLd, ldGraph, SITE_URL, DEFAULT_OG_IMAGE, abs, clip } from '../../../lib/seo'
import type { Metadata } from 'next'
import { getServerSession } from '../../../lib/auth'
import { VerificationBadges } from '../../../components/seo/VerificationBadges'
import { ReviewForm } from '../../../components/review-form'
const ALL_DAYS: ReadonlyArray<string> = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Review = { id: string; rating: number; comment: string | null; createdAt: string; user: { name: string | null } | null }
type DoctorDetail = DoctorCardData & {
  bio?: string | null
  contact?: string | null
  address?: string | null
  websiteUrl?:   string | null
  linkedinUrl?:  string | null
  facebookUrl?:  string | null
  instagramUrl?: string | null
  twitterUrl?:   string | null
  youtubeUrl?:   string | null
  workplace?:    string | null
  workplaceUrl?: string | null
  featuredArticles?: FeaturedArticle[] | null
  featuredPosts?:    FeaturedPost[]    | null
  reviews: Review[]
  averageRating: number | null
  reviewsCount: number
  // Geography fields (may be on DoctorCardData; widened here defensively)
  country?:                  string | null
  state?:                    string | null
  // Kerala-origin + diaspora additive fields (2026-06-08)
  homeDistrict?:             string | null
  college?:                  string | null
  collegeSlug?:              string | null
  batchYear?:                number | null
  ksmcRegNumber?:            string | null
  lineageOrTradition?:       string | null
  localRegBody?:             string | null
  localRegNumber?:           string | null
  localRegCountry?:          string | null
  practiceMode?:             string | null
  specialTreatmentsOffered?: string[] | null
  aboutMl?:                  string | null
}

async function fetchDoctor(id: string): Promise<DoctorDetail | null> {
  try {
    const res = await fetch(`${API}/doctors/${id}`, { next: { revalidate: 60 } })
    if (res.ok) return (await res.json()) as DoctorDetail
    // Not public. The owner or an admin may still preview it when signed in.
    const cookie = (await headers()).get('cookie')
    if (!cookie) return null
    const own = await fetch(`${API}/doctors/${id}`, { headers: { cookie }, cache: 'no-store' })
    return own.ok ? ((await own.json()) as DoctorDetail) : null
  } catch {
    return null
  }
}

async function fetchRelated(district: string, currentId: string): Promise<DoctorCardData[]> {
  try {
    const res = await fetch(`${API}/doctors?district=${encodeURIComponent(district)}&limit=4`, { next: { revalidate: 60 } })
    if (!res.ok) return []
    const data = (await res.json()) as { doctors: DoctorCardData[] }
    return (data.doctors ?? []).filter((d) => d.id !== currentId).slice(0, 3)
  } catch { return [] }
}

function initials(name: string) {
  return name.replace(/^Dr\.?\s*/i, '').split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('')
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id: rawId } = await params
  // Resolve legacy slug → real seed id so the metadata fetch hits the same
  // record the default export will render (otherwise a slug URL would
  // trigger the null-fallback even though the page renders fine).
  const id = LEGACY_SLUG_TO_SEED_ID[rawId] ?? rawId
  const canonical = `/doctors/${id}`
  const doctor = await fetchDoctor(id)

  // Fallback when the metadata-context fetch returns null. This used to
  // emit `title: 'Doctor not found'` + `noindex/nofollow` on EVERY doctor
  // page (Bug 1 + Bug 2, 2026-07-26 GSC report) because the default export
  // renders the doctor from its own fetch even when the metadata fetch
  // races/fails. Give the URL neutral, indexable defaults so the page
  // itself decides whether it renders or redirects; if the default export
  // redirects to /doctors (its null-branch behaviour), Google follows the
  // redirect and the metadata never gets indexed anyway.
  if (!doctor) {
    return {
      title: 'Ayurveda Doctor',
      description: 'Verified Ayurveda doctor profile on AyurConnect — Kerala\'s free directory of BAMS + MD-Ayurveda practitioners.',
      alternates: { canonical },
      openGraph: {
        type: 'profile',
        url:  abs(canonical),
        siteName: 'AyurConnect',
        title: 'Ayurveda Doctor',
        description: 'Verified Ayurveda doctor profile on AyurConnect.',
        images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'AyurConnect' }],
      },
    }
  }

  // ─── Build spec-compliant title / description / OG ─────────────────────
  // Root layout's title.template adds "| AyurConnect", so return just the
  // "{name} — {specialization}" part here.
  const title = `${doctor.name} — ${doctor.specialization}`
  const years = typeof doctor.experienceYears === 'number' && doctor.experienceYears > 0
    ? `${doctor.experienceYears} years` : 'active'
  const qualification = doctor.qualification ?? 'BAMS'
  const location = [doctor.district, doctor.state ?? 'Kerala'].filter(Boolean).join(', ')
  const nameShort = doctor.name.replace(/^Dr\.?\s*/i, '').trim()
  const description = clip(
    `Dr. ${nameShort}, ${doctor.specialization} with ${years} experience. ${qualification} qualified. Based in ${location}. Book online consultation now at AyurConnect.`,
    160,
  )
  const ogImage = doctor.photoUrl ? abs(doctor.photoUrl) : DEFAULT_OG_IMAGE

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: { 'en-IN': canonical, 'x-default': canonical },
    },
    openGraph: {
      type: 'profile',
      url:  abs(canonical),       // canonical doctor URL, not homepage
      siteName: 'AyurConnect',
      title: doctor.name,          // doctor's name only, not the full title
      description,
      locale: 'en_IN',
      alternateLocale: ['ml_IN'],
      images: [{ url: ogImage, width: 1200, height: 630, alt: doctor.name }],
    },
    twitter: {
      card: 'summary_large_image',
      site: '@ayurconnect',
      title: doctor.name,
      description,
      images: [{ url: ogImage, alt: doctor.name }],
    },
    // Explicit index: true overrides any inherited noindex. Kept scoped to
    // approved/public doctors — the /doctors API endpoint already gates
    // visibility, so anything reaching this point is a public profile.
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-snippet': -1,
        'max-image-preview': 'large',
        'max-video-preview': -1,
      },
    },
  }
}

export default async function DoctorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params
  // Legacy seed-doctor-N → name-based slug (301 redirect).
  if (LEGACY_DOCTOR_SLUGS[rawId]) {
    redirect(`/doctors/${LEGACY_DOCTOR_SLUGS[rawId]}`)
  }
  // Slug from the map maps back to the real seed id for data lookup.
  const id = LEGACY_SLUG_TO_SEED_ID[rawId] ?? rawId
  const [doctor, sess] = await Promise.all([fetchDoctor(id), getServerSession()])
  // Doctor removed from DB (or old GSC-crawled CUID) → 301 to /doctors instead
  // of 404. Recovers PageRank + keeps user experience useful. notFound() is
  // still available for pathological invalid IDs by throwing above this line.
  if (!doctor) redirect('/doctors')

  const related = await fetchRelated(doctor.district, doctor.id)
  const specs = doctor.specialization.split(/[,/|]/).map((s) => s.trim()).filter(Boolean)
  const availDays = new Set((doctor.availableDays ?? []).map((d) => d.slice(0, 3)))

  const jsonLd = ldGraph(
    physicianLd({
      id: doctor.id,
      name: doctor.name,
      specialization: doctor.specialization,
      district: doctor.district,
      qualification: doctor.qualification,
      bio: doctor.bio,
      profile: doctor.profile,
      contact: doctor.contact,
      address: doctor.address,
      photoUrl: doctor.photoUrl,
      languages: doctor.languages,
      averageRating: doctor.averageRating,
      reviewsCount: doctor.reviewsCount,
    }),
    breadcrumbLd([
      { name: 'Home', url: '/' },
      { name: 'Doctors', url: '/doctors' },
      { name: doctor.district, url: `/doctors?district=${encodeURIComponent(doctor.district)}` },
      { name: doctor.name, url: `/doctors/${doctor.id}` },
    ]),
  )

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* HERO */}
      <section className="bg-hero-green text-white">
        <div className="container mx-auto px-4 py-12 md:py-16">
          <div className="flex flex-col md:flex-row items-start gap-6">
            {doctor.photoUrl ? (
              // Hero avatar — priority=false because it's below the fold on
              // most mobile viewports; sizes hint keeps mobile downloads
              // small (~112px = 28*4). Falls through remotePatterns in
              // next.config.mjs.
              <Image
                src={doctor.photoUrl}
                alt={doctor.name}
                width={128}
                height={128}
                sizes="(max-width: 768px) 112px, 128px"
                quality={85}
                className="w-28 h-28 md:w-32 md:h-32 rounded-full object-cover ring-4 ring-white/20"
              />
            ) : (
              <div className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-white/15 text-white text-3xl font-semibold flex items-center justify-center ring-4 ring-white/20">
                {initials(doctor.name)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <h1 className="font-serif text-3xl md:text-5xl">{doctor.name}</h1>
                {doctor.ccimVerified && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-gold-500 text-white rounded-full text-xs font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
              </div>
              {doctor.qualification && <p className="text-white/80 mt-1">{doctor.qualification}</p>}
              {doctor.experienceYears != null && <p className="text-white/60 text-sm">{doctor.experienceYears} years of experience</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {specs.map((s) => (
                  <span key={s} className="px-3 py-1 bg-white/12 border border-white/20 rounded-full text-xs text-white">{s}</span>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
                {doctor.averageRating != null && (
                  <span className="flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-gold-400 text-gold-400" />
                    <strong className="text-white">{doctor.averageRating.toFixed(1)}</strong>
                    <span className="text-white/50">({doctor.reviewsCount} reviews)</span>
                  </span>
                )}
                <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {doctor.district}</span>
                {(doctor.languages?.length ?? 0) > 0 && (
                  <span className="flex items-center gap-1.5"><Languages className="w-4 h-4" /> {doctor.languages!.join(', ')}</span>
                )}
                {(doctor.availableDays?.length ?? 0) > 0 && (
                  <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" /> {doctor.availableDays!.join(', ')}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BODY */}
      <div className="container mx-auto px-4 py-12 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10">
        {/* LEFT */}
        <div className="space-y-10">
          <VerificationBadges entityType="doctor" entityId={doctor.id} />

          {(doctor.homeDistrict || doctor.college || doctor.lineageOrTradition || doctor.ksmcRegNumber) && (
            <section>
              <h2 className="text-2xl text-kerala-700 mb-3">Kerala roots</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                {doctor.homeDistrict && (
                  <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
                    <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Home district</div>
                    <div className="font-medium text-gray-900 mt-0.5">{doctor.homeDistrict}, Kerala</div>
                  </div>
                )}
                {doctor.college && (
                  <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
                    <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Ayurveda college</div>
                    <div className="font-medium text-gray-900 mt-0.5">
                      {doctor.collegeSlug ? <Link href={`/colleges/${doctor.collegeSlug}/alumni`} className="text-kerala-700 hover:underline">{doctor.college}</Link> : doctor.college}
                      {doctor.batchYear && <span className="text-xs text-gray-500 ml-2">Batch of {doctor.batchYear}</span>}
                    </div>
                  </div>
                )}
                {doctor.lineageOrTradition && (
                  <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card md:col-span-2">
                    <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Lineage / tradition</div>
                    <div className="font-medium text-gray-900 mt-0.5">{doctor.lineageOrTradition}</div>
                  </div>
                )}
                {doctor.ksmcRegNumber && (
                  <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
                    <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">KSMC registration</div>
                    <div className="font-medium text-gray-900 mt-0.5 font-mono text-xs">{doctor.ksmcRegNumber.slice(0, 4)}•••{doctor.ksmcRegNumber.slice(-3)}</div>
                  </div>
                )}
              </div>
            </section>
          )}

          {(doctor.country !== 'IN' || doctor.localRegBody || doctor.workplace) && (
            <section>
              <h2 className="text-2xl text-kerala-700 mb-3">Currently practicing</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
                  <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Location</div>
                  <div className="font-medium text-gray-900 mt-0.5">{doctor.district}{doctor.state ? `, ${doctor.state}` : ''}{doctor.country && doctor.country !== 'IN' ? `, ${doctor.country}` : ''}</div>
                </div>
                {doctor.practiceMode && (
                  <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
                    <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Practice mode</div>
                    <div className="font-medium text-gray-900 mt-0.5 capitalize">{doctor.practiceMode === 'both' ? 'In-person + teleconsult' : doctor.practiceMode.replace('_', ' ')}</div>
                  </div>
                )}
                {doctor.localRegBody && doctor.localRegNumber && (
                  <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card md:col-span-2">
                    <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Local regulatory registration</div>
                    <div className="font-medium text-gray-900 mt-0.5">{doctor.localRegBody} · <span className="font-mono text-xs">{doctor.localRegNumber.slice(0, 3)}•••{doctor.localRegNumber.slice(-3)}</span></div>
                  </div>
                )}
              </div>
            </section>
          )}

          {(doctor.specialTreatmentsOffered?.length ?? 0) > 0 && (
            <section>
              <h2 className="text-2xl text-kerala-700 mb-3">Treatments offered</h2>
              <div className="flex flex-wrap gap-2">
                {doctor.specialTreatmentsOffered!.map((t: string) => (
                  <Link key={t} href={`/treatments/${t.toLowerCase().replace(/\s+/g, '-')}`} className="px-3 py-1.5 bg-kerala-50 border border-kerala-200 rounded-full text-sm text-kerala-800 hover:bg-kerala-100">{t}</Link>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-2xl text-kerala-700 mb-3">About {doctor.name}</h2>
            {doctor.aboutMl && (
              <div className="mb-4 p-3 bg-kerala-50 border border-kerala-100 rounded-card">
                <p className="text-[10px] uppercase tracking-wider text-kerala-700 font-semibold mb-1">മലയാളം</p>
                <p className="text-gray-800 leading-relaxed whitespace-pre-line">{doctor.aboutMl}</p>
              </div>
            )}
            {doctor.bio ? (
              <p className="text-gray-700 leading-relaxed whitespace-pre-line">{doctor.bio}</p>
            ) : doctor.profile ? (
              <p className="text-gray-700 leading-relaxed">{doctor.profile}</p>
            ) : !doctor.aboutMl ? (
              <p className="text-muted italic">No bio added yet.</p>
            ) : null}
          </section>

          <section>
            <h2 className="text-2xl text-kerala-700 mb-4">Practice details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              {doctor.qualification && (
                <div className="flex items-start gap-3 bg-white border border-gray-100 rounded-card p-4 shadow-card">
                  <Award className="w-5 h-5 text-kerala-700 mt-0.5" />
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted">Qualification</div>
                    <div className="font-medium text-gray-900">{doctor.qualification}</div>
                  </div>
                </div>
              )}
              {doctor.experienceYears != null && (
                <div className="flex items-start gap-3 bg-white border border-gray-100 rounded-card p-4 shadow-card">
                  <Stethoscope className="w-5 h-5 text-kerala-700 mt-0.5" />
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted">Experience</div>
                    <div className="font-medium text-gray-900">{doctor.experienceYears} years</div>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3 bg-white border border-gray-100 rounded-card p-4 shadow-card">
                <MapPin className="w-5 h-5 text-kerala-700 mt-0.5" />
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted">District</div>
                  <div className="font-medium text-gray-900">{doctor.district}</div>
                  {doctor.address && <div className="text-xs text-muted">{doctor.address}</div>}
                </div>
              </div>
              {doctor.workplace && (
                <div className="flex items-start gap-3 bg-white border border-gray-100 rounded-card p-4 shadow-card">
                  <Stethoscope className="w-5 h-5 text-kerala-700 mt-0.5" />
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted">Practises at</div>
                    <div className="font-medium text-gray-900">{doctor.workplace}</div>
                    {doctor.workplaceUrl && (
                      <a href={doctor.workplaceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-kerala-700 hover:underline">
                        Visit clinic →
                      </a>
                    )}
                  </div>
                </div>
              )}
              {(doctor.languages?.length ?? 0) > 0 && (
                <div className="flex items-start gap-3 bg-white border border-gray-100 rounded-card p-4 shadow-card">
                  <Languages className="w-5 h-5 text-kerala-700 mt-0.5" />
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted">Languages</div>
                    <div className="font-medium text-gray-900">{doctor.languages!.join(', ')}</div>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3 bg-white border border-gray-100 rounded-card p-4 shadow-card">
                <Users className="w-5 h-5 text-kerala-700 mt-0.5" />
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted">Online consult</div>
                  <div className="font-medium text-gray-900">{doctor.availableForOnline ? 'Yes' : 'In-person only'}</div>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl text-kerala-700 mb-4">Available days</h2>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((d) => {
                const on = availDays.has(d)
                return (
                  <span
                    key={d}
                    className={
                      on
                        ? 'px-3.5 py-1.5 rounded-md bg-kerala-600 text-white text-xs font-medium'
                        : 'px-3.5 py-1.5 rounded-md bg-white border border-gray-200 text-gray-400 text-xs'
                    }
                  >
                    {d}
                  </span>
                )
              })}
            </div>
          </section>

          {Array.isArray(doctor.featuredArticles) && doctor.featuredArticles.length > 0 && (
            <section>
              <h2 className="text-2xl text-kerala-700 mb-4">Health articles + writing</h2>
              <div className="bg-white border border-gray-100 rounded-card p-5 shadow-card">
                <FeaturedArticlesDisplay items={doctor.featuredArticles} />
              </div>
            </section>
          )}

          {Array.isArray(doctor.featuredPosts) && doctor.featuredPosts.length > 0 && (
            <section>
              <h2 className="text-2xl text-kerala-700 mb-4">Featured social posts</h2>
              <FeaturedPostsDisplay items={doctor.featuredPosts} />
            </section>
          )}

          <section>
            <h2 className="text-2xl text-kerala-700 mb-4">Patient reviews</h2>
            <div className="mb-5">
              <ReviewForm doctorId={doctor.id} signedIn={!!sess} />
            </div>
            {doctor.reviews.length === 0 ? (
              <p className="text-muted italic">No reviews yet — be the first.</p>
            ) : (
              <div className="space-y-3">
                {doctor.reviews.map((r) => (
                  <article key={r.id} className="bg-white border border-gray-100 rounded-card p-5 shadow-card">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={i < r.rating ? 'w-4 h-4 fill-gold-400 text-gold-400' : 'w-4 h-4 text-gray-200'} />
                        ))}
                        <span className="ml-2 text-xs text-muted">{r.user?.name ?? 'Verified patient'}</span>
                      </div>
                      <span className="text-xs text-subtle">{new Date(r.createdAt).toLocaleDateString()}</span>
                    </div>
                    {r.comment && <p className="mt-2 text-sm text-gray-700 leading-relaxed">{r.comment}</p>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT — sticky sidebar */}
        <aside className="space-y-4 self-start">
          {/* WhatsApp + callback booking (Task 12) */}
          <BookingCard doctorId={doctor.id} doctorName={doctor.name} specialization={doctor.specialization} />
          <div className="bg-white rounded-card border border-gray-100 shadow-cardLg p-6">
            <h3 className="font-serif text-xl text-kerala-700">Schedule online slot</h3>
            <p className="text-sm text-muted mt-1">Pick a video or in-person slot.</p>
            <Link
              href={`/book/${doctor.id}`}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-kerala-700 text-kerala-700 hover:bg-kerala-50 font-semibold rounded-md text-sm"
            >
              Book Now <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="text-[11px] text-subtle mt-2 leading-relaxed">
              You&apos;ll be asked to sign in if you&apos;re not already. Both video and in-person visits are supported.
            </p>
          </div>

          {doctor.ccimVerified && (
            <div className="bg-kerala-50 border border-kerala-100 rounded-card p-5">
              <div className="flex items-center gap-2 text-kerala-700 font-semibold text-sm">
                <ShieldCheck className="w-4 h-4" /> Verified
              </div>
              <p className="text-xs text-gray-700 mt-2 leading-relaxed">
                Cross-checked against the Central Council of Indian Medicine register. Practice license, qualification, and registration are all valid as of last verification.
              </p>
            </div>
          )}

          <div className="bg-white rounded-card border border-gray-100 p-5 space-y-2 text-sm">
            {doctor.contact && (
              <a href={`tel:${doctor.contact}`} className="flex items-center gap-2 text-gray-700 hover:text-kerala-700">
                <Phone className="w-4 h-4" /> {doctor.contact}
              </a>
            )}
            <a href={`https://wa.me/?text=${encodeURIComponent(`I recommend Dr. ${doctor.name.replace(/^Dr\.?\s*/i, '')} (${doctor.specialization}, ${doctor.district}). View profile: https://ayurconnect.com/doctors/${doctor.id}`)}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-gray-700 hover:text-kerala-700">
              <Share2 className="w-4 h-4" /> Share profile
            </a>
            <Link href={`/doctors/${doctor.id}/card`} className="flex items-center gap-2 text-gray-700 hover:text-kerala-700">
              <Share2 className="w-4 h-4" /> Digital visiting card
            </Link>
            <ReportListing name={doctor.name} path={`/doctors/${doctor.id}`} />
            <a href={`mailto:hello@ayurconnect.com?subject=Question about ${encodeURIComponent(doctor.name)}`} className="flex items-center gap-2 text-gray-700 hover:text-kerala-700">
              <Mail className="w-4 h-4" /> Contact us
            </a>
          </div>

          {/* Social links — renders only if doctor filled any; WhatsApp auto-derived from contact phone */}
          {(doctor.websiteUrl || doctor.linkedinUrl || doctor.facebookUrl || doctor.instagramUrl || doctor.twitterUrl || doctor.youtubeUrl || doctor.contact) && (
            <div className="bg-white rounded-card border border-gray-100 p-5">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Follow / connect</h3>
              <SocialLinksDisplay
                links={{
                  websiteUrl:   doctor.websiteUrl,
                  linkedinUrl:  doctor.linkedinUrl,
                  facebookUrl:  doctor.facebookUrl,
                  instagramUrl: doctor.instagramUrl,
                  twitterUrl:   doctor.twitterUrl,
                  youtubeUrl:   doctor.youtubeUrl,
                }}
                whatsappPhone={doctor.contact}
              />
            </div>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="bg-cream py-14">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl text-kerala-700 mb-6">More {doctor.specialization} doctors in {doctor.district}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {related.map((r) => <DoctorCard key={r.id} doctor={r} />)}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
