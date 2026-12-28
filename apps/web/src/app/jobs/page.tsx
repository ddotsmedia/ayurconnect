import Link from '../../components/quiet-link'
import { GradientHero } from '@ayurconnect/ui'
import { Briefcase, MapPin, Calendar, FileText, ShieldCheck, MessageCircle, Bot, GraduationCap, Globe2, Plane, ArrowRight, TrendingUp, Building2, Users, AlertCircle, Stethoscope, Filter } from 'lucide-react'
import { API_INTERNAL as API } from '../../lib/server-fetch'
import { WhatsAppAlertsForm } from './_whatsapp-alerts-form'
import { SaveHeart } from './_save-heart'
import { getServerSession } from '../../lib/auth'
import { headers as nextHeaders } from 'next/headers'
import { jobPostingLd, breadcrumbLd, ldGraph } from '../../lib/seo'

type Job = {
  id: string
  title: string
  description: string
  type: string
  district: string | null
  salary: string | null
  createdAt: string
  user?: { name: string | null; email: string } | null
}

const TYPE_TONE: Record<string, { label: string; bg: string; text: string }> = {
  doctor: { label: 'Doctor', bg: 'bg-kerala-50', text: 'text-kerala-700' },
  therapist: { label: 'Therapist', bg: 'bg-amber-50', text: 'text-amber-700' },
  pharmacist: { label: 'Pharmacist', bg: 'bg-blue-50', text: 'text-blue-700' },
  government: { label: 'Government', bg: 'bg-rose-50', text: 'text-rose-700' },
  clinic: { label: 'Clinic', bg: 'bg-purple-50', text: 'text-purple-700' },
  teaching: { label: 'Teaching', bg: 'bg-teal-50', text: 'text-teal-700' },
}

// Skills inferred from job type for tag display
const TYPE_SKILLS: Record<string, string[]> = {
  doctor: ['Panchakarma', 'Clinical Diagnosis', 'Nadi Pariksha'],
  therapist: ['Abhyanga', 'Shirodhara', 'Kizhi'],
  pharmacist: ['Ayurvedic Formulation', 'Drug Dispensing'],
  government: ['BAMS', 'KMC Registration'],
  teaching: ['Clinical Teaching', 'Research'],
  clinic: ['Patient Care', 'OPD Management'],
}

// Relative date helper
function relativeDate(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return '1 day ago'
  if (days < 7) return `${days} days ago`
  if (days < 30) return `${Math.floor(days / 7)}w ago`
  return `${Math.floor(days / 30)}mo ago`
}

type SiteStats = { doctors?: { total?: number }; hospitals?: number }

// Live site-wide counts (doctors, hospitals) from the database via /stats.
async function fetchSiteStats(): Promise<SiteStats> {
  try {
    const res = await fetch(`${API}/stats`, { next: { revalidate: 60 } })
    if (!res.ok) return {}
    return (await res.json()) as SiteStats
  } catch { return {} }
}

async function fetchJobs(): Promise<Job[]> {
  try {
    const res = await fetch(`${API}/jobs?limit=50`, { next: { revalidate: 60 } })
    if (!res.ok) return []
    const data = (await res.json()) as { jobs: Job[] }
    return data.jobs ?? []
  } catch { return [] }
}

// Server-side hydrate of saved-job IDs so the heart on every card renders in
// the correct state on first paint (no flash). Silently no-ops for logged-out
// visitors â the SaveHeart click handler falls back to a sign-in redirect.
async function fetchSavedIds(): Promise<Set<string>> {
  const sess = await getServerSession()
  if (!sess) return new Set()
  try {
    const h = await nextHeaders(); const cookie = h.get('cookie') ?? ''
    const res = await fetch(`${API}/jobs-portal/wishlist/ids`, { headers: { cookie }, cache: 'no-store' })
    if (!res.ok) return new Set()
    const data = await res.json() as { ids: string[] }
    return new Set(data.ids)
  } catch { return new Set() }
}

// Server-side hydrate of applied-job IDs so the "â Applied" badge shows on
// first paint. Returns { ids: Set, applied: { [jobId]: ISOdate } } so cards
// can render "Applied on <date>" without a second round-trip.
async function fetchAppliedIds(): Promise<{ ids: Set<string>; applied: Record<string, string> }> {
  const sess = await getServerSession()
  if (!sess) return { ids: new Set(), applied: {} }
  try {
    const h = await nextHeaders(); const cookie = h.get('cookie') ?? ''
    const res = await fetch(`${API}/jobs-portal/wishlist/applied-ids`, { headers: { cookie }, cache: 'no-store' })
    if (!res.ok) return { ids: new Set(), applied: {} }
    const data = await res.json() as { ids: string[]; applied?: Record<string, string> }
    return { ids: new Set(data.ids ?? []), applied: data.applied ?? {} }
  } catch { return { ids: new Set(), applied: {} } }
}

export const metadata = {
  title: 'Ayurveda Jobs in Kerala â Doctors, Therapists, Pharmacists',
  alternates: { canonical: '/jobs' },
  description: "Kerala's largest Ayurveda jobs board. BAMS doctors, Panchakarma therapists, AYUSH pharmacists, government posts, Gulf openings. Updated daily.",
}

export default async function JobsPage() {
  const [jobs, savedIds, appliedInfo, siteStats] = await Promise.all([fetchJobs(), fetchSavedIds(), fetchAppliedIds(), fetchSiteStats()])

  // Derive stats from live job data
  const govtJobs = jobs.filter(j => j.type === 'government').length
  const recentJobs = jobs.filter(j => {
    const days = Math.floor((Date.now() - new Date(j.createdAt).getTime()) / 86400000)
    return days < 7
  }).length

  const intlJobs = jobs.filter(j => !!(j.district && ['uae', 'dubai', 'qatar', 'saudi', 'uk', 'usa'].some(loc => j.district!.toLowerCase().includes(loc)))).length
  // Stat tiles show real numbers only; a tile whose value is 0 is hidden.
  const statTiles = [
    { label: 'Active Jobs', value: jobs.length },
    { label: 'New This Week', value: recentJobs },
    { label: 'International', value: intlJobs },
    { label: 'Govt / AYUSH', value: govtJobs },
    { label: 'Hospitals Listed', value: siteStats.hospitals ?? 0 },
    { label: 'Doctors Registered', value: siteStats.doctors?.total ?? 0 },
  ].filter(t => t.value > 0)

  // One JobPosting node per job â Google Jobs reads these and may surface
  // them in the Google Jobs box at the top of SERPs.
  const jsonLd = ldGraph(
    breadcrumbLd([
      { name: 'Home', url: '/' },
      { name: 'Ayurveda Jobs', url: '/jobs' },
    ]),
    ...jobs.map((j) => jobPostingLd({
      id: j.id,
      title: j.title,
      description: j.description,
      type: j.type,
      district: j.district,
      salary: j.salary,
      createdAt: j.createdAt,
      employerName: j.user?.name ?? null,
    })),
  )

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* ââ Hero ââ */}
      <GradientHero variant="jobs" size="md">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur rounded-full text-xs text-white/90 border border-white/20 mb-4">
            <Briefcase className="w-3 h-3" /> Kerala-first Ayurveda careers
          </span>
          <h1 className="text-3xl md:text-5xl text-white">Ayurveda Jobs Board</h1>
          <p className="text-white/70 mt-3">
            Doctors, therapists, pharmacists, researchers, teachers â Kerala&apos;s
            exclusive Ayurveda jobs board. Government posts, private clinics,
            international (Gulf / UK / US) openings.
          </p>
          <form action="/jobs/search" className="mt-5 flex flex-wrap gap-2 bg-white/10 backdrop-blur p-2 rounded-lg border border-white/15">
            <input name="q" placeholder="Job title, skill, hospital..." className="flex-1 min-w-[180px] px-3 py-2 rounded text-sm text-ink bg-white" />
            <select name="location" className="px-3 py-2 rounded text-sm text-ink bg-white">
              <option value="">Any location</option>
              <option value="kerala">Kerala</option>
              <option value="uae">UAE</option>
              <option value="qatar">Qatar</option>
              <option value="saudi-arabia">Saudi Arabia</option>
              <option value="uk">UK</option>
              <option value="remote">Remote</option>
            </select>
            <select name="specialty" className="px-3 py-2 rounded text-sm text-ink bg-white">
              <option value="">Any specialty</option>
              <option value="panchakarma">Panchakarma</option>
              <option value="kayachikitsa">Kayachikitsa</option>
              <option value="shalya">Shalya</option>
              <option value="prasuti-tantra">Prasuti Tantra</option>
              <option value="wellness">Wellness</option>
            </select>
            <select name="experience" className="px-3 py-2 rounded text-sm text-ink bg-white">
              <option value="">Any experience</option>
              <option value="fresher">Fresher (0â1 yr)</option>
              <option value="junior">Junior (1â3 yrs)</option>
              <option value="mid">Mid (3â7 yrs)</option>
              <option value="senior">Senior (7+ yrs)</option>
            </select>
            <button className="px-4 py-2 bg-gold-500 hover:bg-gold-600 text-white text-sm font-semibold rounded">Search</button>
          </form>
          <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-white/85">
            <span className="opacity-80">Job type:</span>
            <Link href="/jobs" className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded-full border border-white/25 font-semibold">All</Link>
            <Link href="/jobs/doctor" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð¨ââï¸ Doctor</Link>
            <Link href="/jobs/therapist" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð Therapist</Link>
            <Link href="/jobs/government-ayurveda-jobs" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ðï¸ Government</Link>
            <Link href="/jobs/teaching" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð Teaching</Link>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/85">
            <span className="opacity-80">Quick filters:</span>
            <Link href="/jobs/walk-in" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð Walk-in</Link>
            <Link href="/jobs/immediate-hiring" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð´ Urgent</Link>
            <Link href="/jobs/freshers" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð Freshers</Link>
            <Link href="/jobs/remote" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð  Remote</Link>
            <Link href="/jobs/locum" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">â±ï¸ Locum</Link>
            <Link href="/jobs/salary-calculator" className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full border border-white/15">ð° Salary</Link>
            <Link href="/jobs/post" className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-kerala-800 hover:bg-cream rounded-md text-sm font-semibold">
              + Post a Job Free
            </Link>
          </div>
        </div>
      </GradientHero>

      {/* ââ Stats Strip ââ */}
      {statTiles.length > 0 && (
        <div className="bg-white border-b border-gray-100">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap">
              {statTiles.map((t) => (
                <div key={t.label} className="flex-1 min-w-[120px] py-3 px-4 border-r border-gray-100 last:border-r-0 text-center">
                  <p className="text-2xl font-bold text-kerala-700 font-mono">{t.value.toLocaleString('en-IN')}</p>
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 mt-0.5">{t.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ââ 3-Column Layout ââ */}
      <div className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] xl:grid-cols-[220px_1fr_280px] gap-6 items-start">

          {/* ââ LEFT: Advanced Filter Sidebar ââ */}
          <aside className="hidden lg:block">
            <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card sticky top-20">
              <div className="flex items-center gap-2 mb-4">
                <Filter className="w-4 h-4 text-kerala-700" />
                <h2 className="font-semibold text-sm text-ink">Filters</h2>
              </div>

              {/* Job Type */}
              <div className="mb-4">
                <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-2">Job Type</h3>
                <div className="space-y-1.5">
                  {[
                    { label: 'Doctor', href: '/jobs/doctor', emoji: 'ð¨ââï¸' },
                    { label: 'Therapist', href: '/jobs/therapist', emoji: 'ð' },
                    { label: 'Pharmacist', href: '/jobs', emoji: 'ð' },
                    { label: 'Government', href: '/jobs/government-ayurveda-jobs', emoji: 'ðï¸' },
                    { label: 'Teaching', href: '/jobs/teaching', emoji: 'ð' },
                    { label: 'Research', href: '/jobs', emoji: 'ð¬' },
                    { label: 'Locum / Contract', href: '/jobs/locum', emoji: 'â±ï¸' },
                  ].map(item => (
                    <Link key={item.label} href={item.href}
                      className="flex items-center gap-2 text-xs text-gray-700 hover:text-kerala-700 py-0.5">
                      <span>{item.emoji}</span>
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 mb-4">
                <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-2">Work Mode</h3>
                <div className="space-y-1.5">
                  {['Full-time', 'Part-time', 'Contract', 'Remote', 'Locum'].map(m => (
                    <label key={m} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                      <input type="checkbox" className="accent-kerala-700" /> {m}
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 mb-4">
                <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-2">Experience</h3>
                <div className="space-y-1.5">
                  {['Fresher (0â1 yr)', 'Junior (1â3 yrs)', 'Mid (3â7 yrs)', 'Senior (7+ yrs)', 'Consultant (10+)'].map(e => (
                    <label key={e} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                      <input type="checkbox" className="accent-kerala-700" /> {e}
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 mb-4">
                <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-2">Location</h3>
                <div className="space-y-1.5">
                  {[
                    { label: 'Kerala', href: '/jobs' },
                    { label: 'UAE / Dubai', href: '/jobs' },
                    { label: 'Qatar', href: '/jobs' },
                    { label: 'Saudi Arabia', href: '/jobs' },
                    { label: 'UK / Europe', href: '/jobs' },
                    { label: 'Remote', href: '/jobs/remote' },
                  ].map(loc => (
                    <Link key={loc.label} href={loc.href}
                      className="flex items-center gap-2 text-xs text-gray-700 hover:text-kerala-700 py-0.5">
                      <MapPin className="w-3 h-3 text-gray-400" /> {loc.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 mb-4">
                <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-2">Date Posted</h3>
                <div className="space-y-1.5">
                  {['Today', 'Last 7 days', 'Last 30 days', 'Any time'].map(d => (
                    <label key={d} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                      <input type="radio" name="date" className="accent-kerala-700" /> {d}
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 mb-4">
                <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-2">Qualification</h3>
                <div className="space-y-1.5">
                  {['BAMS', 'BAMS + MD/MS', 'PhD', 'Diploma'].map(q => (
                    <label key={q} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                      <input type="checkbox" className="accent-kerala-700" /> {q}
                    </label>
                  ))}
                </div>
              </div>

              <Link href="/jobs/alerts"
                className="mt-2 flex items-center justify-center gap-1.5 w-full py-2 border border-dashed border-kerala-200 rounded text-xs text-kerala-700 hover:bg-kerala-50 font-medium">
                ð Save this search
              </Link>
            </div>
          </aside>

          {/* ââ CENTER: Job Cards ââ */}
          <main>
            {/* Job Tools strip */}
            <section className="mb-5">
              <div className="flex flex-wrap gap-2">
                {[
                  { href: '/jobs/career-advisor',   label: 'ð§­ Career Advisor',    badge: 'AI'   },
                  { href: '/jobs/resume-builder',    label: 'ð Resume Builder',    badge: 'AI'   },
                  { href: '/jobs/resume-score',      label: 'â­ Resume Score',      badge: 'AI'   },
                  { href: '/jobs/assessments',       label: 'ð§ª Skill Tests',       badge: null   },
                  { href: '/jobs/interview-prep',    label: 'ðï¸ Interview Prep',    badge: 'AI'   },
                  { href: '/jobs/salary-calculator', label: 'ð° Salary Calculator', badge: null   },
                  { href: '/jobs/licensing',         label: 'ðºï¸ Licensing Guides',  badge: null   },
                ].map((c) => (
                  <Link key={c.href} href={c.href}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-full text-xs font-medium text-gray-700 hover:border-kerala-300 hover:text-kerala-700 shadow-sm">
                    {c.label}
                    {c.badge && <span className="px-1.5 py-0.5 bg-kerala-700 text-white rounded text-[9px] font-bold">{c.badge}</span>}
                  </Link>
                ))}
              </div>
            </section>

            {/* Results bar */}
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <p className="text-sm text-gray-600">
                <span className="font-semibold text-ink">{jobs.length}</span> jobs found
              </p>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span>Sort:</span>
                <Link href="/jobs" className="underline text-kerala-700">Best match</Link>
                <span>Â·</span>
                <Link href="/jobs?sort=newest" className="hover:underline">Newest</Link>
              </div>
            </div>

            {/* Job Cards */}
            {jobs.length === 0 ? (
              <div className="text-center py-12 px-4 bg-white border border-gray-100 rounded-card">
                <Briefcase className="w-10 h-10 mx-auto mb-3 text-kerala-700 opacity-40" />
                <p className="font-semibold text-ink">No open positions right now</p>
                <p className="text-sm text-gray-600 mt-1 max-w-md mx-auto">
                  New Ayurveda openings are added as hospitals and clinics post them. Hiring? Post a job free, or get a WhatsApp alert the moment a matching job is listed.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <Link href="/jobs/post" className="inline-flex items-center gap-1.5 px-4 py-2 bg-kerala-700 text-white hover:bg-kerala-800 rounded-md text-sm font-semibold">
                    + Post a Job
                  </Link>
                  <a href="#job-alerts" className="inline-flex items-center gap-1.5 px-4 py-2 border border-green-600 text-green-700 hover:bg-green-50 rounded-md text-sm font-semibold">
                    <MessageCircle className="w-4 h-4" /> Get WhatsApp job alerts
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {jobs.map((j) => {
                  const tone = TYPE_TONE[j.type] ?? { label: j.type, bg: 'bg-gray-100', text: 'text-gray-700' }
                  const isSaved = savedIds.has(j.id)
                  const isApplied = appliedInfo.ids.has(j.id)
                  const skills = TYPE_SKILLS[j.type] ?? []
                  const daysAgo = Math.floor((Date.now() - new Date(j.createdAt).getTime()) / 86400000)
                  const isUrgent = daysAgo < 2
                  const isNew = daysAgo < 7
                  const isGovt = j.type === 'government'
                  const isIntl = !!(j.district && ['uae', 'dubai', 'qatar', 'saudi', 'uk', 'usa'].some(loc => j.district!.toLowerCase().includes(loc)))
                  return (
                    <article key={j.id} id={j.id}
                      className="bg-white border border-gray-100 rounded-card shadow-card hover:shadow-cardLg hover:border-kerala-200 transition-all">
                      <div className="p-4">
                        {/* Top row: logo + title + save heart */}
                        <div className="flex items-start gap-3 mb-2">
                          <div className="w-10 h-10 rounded-lg bg-kerala-50 border border-kerala-100 flex items-center justify-center flex-shrink-0 text-lg">
                            {isGovt ? 'ðï¸' : isIntl ? 'ð' : j.type === 'therapist' ? 'ð' : j.type === 'teaching' ? 'ð' : 'ð©º'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <Link href={`/jobs/${j.id}`} className="font-semibold text-ink hover:text-kerala-700 line-clamp-1 text-sm leading-snug">
                              {j.title}
                            </Link>
                            {j.user?.name && (
                              <p className="text-xs text-kerala-700 font-medium mt-0.5">{j.user.name}</p>
                            )}
                          </div>
                          <SaveHeart jobId={j.id} initialSaved={isSaved} size={4} />
                        </div>

                        {/* Badges row */}
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          <span className={`${tone.bg} ${tone.text} px-2 py-0.5 rounded-full text-[11px] font-medium`}>
                            {tone.label}
                          </span>
                          {isUrgent && (
                            <span className="bg-red-50 text-red-600 px-2 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1">
                              <AlertCircle className="w-2.5 h-2.5" /> Urgent
                            </span>
                          )}
                          {isNew && !isUrgent && (
                            <span className="bg-kerala-50 text-kerala-700 px-2 py-0.5 rounded-full text-[11px] font-medium">
                              New
                            </span>
                          )}
                          {isGovt && (
                            <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full text-[11px] font-medium">
                              Government
                            </span>
                          )}
                          {isIntl && (
                            <span className="bg-teal-50 text-teal-700 px-2 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1">
                              <Globe2 className="w-2.5 h-2.5" /> International
                            </span>
                          )}
                          {isApplied && (
                            <span className="bg-green-50 text-green-700 px-2 py-0.5 rounded-full text-[11px] font-medium">
                              â Applied
                            </span>
                          )}
                        </div>

                        {/* Meta row: location + date + salary */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mb-2">
                          {j.district && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-gray-400" />
                              {j.district}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-gray-400" />
                            {relativeDate(j.createdAt)}
                          </span>
                          {j.salary && (
                            <span className="text-green-700 font-medium">{j.salary}</span>
                          )}
                        </div>

                        {/* Description */}
                        <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed mb-2.5">{j.description}</p>

                        {/* Skills tags */}
                        {skills.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {skills.map(s => (
                              <span key={s} className="px-1.5 py-0.5 bg-gray-50 border border-gray-100 text-[10px] text-gray-600 rounded">
                                {s}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Footer: apply button */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-50">
                          <Link href={`/jobs/${j.id}`}
                            className="text-xs text-gray-500 hover:text-kerala-700">
                            View details â
                          </Link>
                          <Link href={`/jobs/${j.id}#apply`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-kerala-700 hover:bg-kerala-800 text-white text-xs font-semibold rounded-md">
                            Apply Now <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            {/* Load more */}
            {jobs.length >= 50 && (
              <div className="mt-5 text-center">
                <Link href="/jobs/search"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 border border-kerala-200 text-kerala-700 hover:bg-kerala-50 rounded font-semibold text-sm">
                  View all jobs <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </main>

          {/* ââ RIGHT: Sidebar ââ */}
          <aside className="hidden xl:block space-y-5">

            {/* International Openings Banner */}
            <div className="rounded-card overflow-hidden border border-teal-100 shadow-card">
              <div className="bg-gradient-to-br from-teal-700 to-teal-800 p-4 text-white">
                <div className="flex items-center gap-2 mb-2">
                  <Plane className="w-4 h-4" />
                  <span className="font-semibold text-sm">International Openings</span>
                </div>
                <p className="text-xs text-teal-100 mb-3">UAE, Qatar, Saudi, UK & more</p>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {['ð¦ðª UAE', 'ð¶ð¦ Qatar', 'ð¸ð¦ KSA', 'ð¬ð§ UK', 'ðºð¸ USA', 'ð©ðª Germany'].map(f => (
                    <span key={f} className="text-[11px] px-2 py-0.5 bg-white/15 rounded">{f}</span>
                  ))}
                </div>
                <Link href="/jobs/licensing"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 border border-white/30 rounded text-xs font-semibold text-white">
                  Licensing Guides <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Demand Heatmap */}
            <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
              <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-3 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" /> Hiring Demand by Region
              </h3>
              <div className="grid grid-cols-5 gap-1 mb-2">
                {[
                  { code: 'KL', level: 5, label: 'Kerala' },
                  { code: 'AE', level: 4, label: 'UAE' },
                  { code: 'KA', level: 4, label: 'Karnataka' },
                  { code: 'QA', level: 3, label: 'Qatar' },
                  { code: 'TN', level: 3, label: 'Tamil Nadu' },
                  { code: 'SA', level: 4, label: 'Saudi Arabia' },
                  { code: 'DL', level: 2, label: 'Delhi' },
                  { code: 'UK', level: 2, label: 'UK' },
                  { code: 'MH', level: 2, label: 'Maharashtra' },
                  { code: 'DE', level: 1, label: 'Germany' },
                ].map(r => {
                  const opacity = r.level === 5 ? 'bg-kerala-700' : r.level === 4 ? 'bg-kerala-500' : r.level === 3 ? 'bg-kerala-300' : r.level === 2 ? 'bg-gray-300' : 'bg-gray-200'
                  const textColor = r.level >= 3 ? 'text-white' : 'text-gray-500'
                  return (
                    <div key={r.code} title={r.label}
                      className={`${opacity} ${textColor} aspect-square rounded flex items-center justify-center text-[9px] font-bold`}>
                      {r.code}
                    </div>
                  )
                })}
              </div>
              <div className="flex gap-2 text-[9px] text-gray-400">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-kerala-700 inline-block" /> Very high</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-kerala-300 inline-block" /> Medium</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-gray-200 inline-block" /> Low</span>
              </div>
            </div>

            {/* WhatsApp / Email Alerts */}
            <div id="job-alerts" className="bg-white border border-gray-100 rounded-card p-4 shadow-card scroll-mt-24">
              <h3 className="font-semibold text-sm text-ink mb-1 flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-green-600" /> Job Alerts
              </h3>
              <p className="text-xs text-gray-600 mb-3">Get matching jobs via WhatsApp or email</p>
              <WhatsAppAlertsForm />
            </div>

            {/* AI Career Tools */}
            <div className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
              <h3 className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-3">AI Career Tools</h3>
              <div className="space-y-2">
                {[
                  { href: '/jobs/career-advisor', icon: 'ð¤', title: 'Career Advisor', sub: 'Personalized guidance' },
                  { href: '/jobs/resume-builder', icon: 'ð', title: 'Resume Builder', sub: 'ATS-optimised Ayurveda CV' },
                  { href: '/jobs/resume-score', icon: 'â­', title: 'Resume Score', sub: 'Score your CV in 30 sec' },
                  { href: '/jobs/interview-prep', icon: 'ðï¸', title: 'Interview Prep', sub: 'AI mock questions' },
                  { href: '/jobs/assessments', icon: 'ð§ª', title: 'Skill Assessments', sub: 'Get verified badges' },
                  { href: '/jobs/career-paths', icon: 'ðºï¸', title: 'Career Paths', sub: 'BAMS â Specialist â Senior' },
                ].map(tool => (
                  <Link key={tool.href} href={tool.href}
                    className="flex items-center gap-2.5 p-2 bg-gray-50 rounded hover:bg-kerala-50 hover:border-kerala-100 border border-transparent transition-colors">
                    <span className="text-lg flex-shrink-0">{tool.icon}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{tool.title}</p>
                      <p className="text-[10px] text-gray-500 truncate">{tool.sub}</p>
                    </div>
                    <ArrowRight className="w-3 h-3 text-gray-400 ml-auto flex-shrink-0" />
                  </Link>
                ))}
              </div>
            </div>

            {/* Post a Job CTA */}
            <div className="bg-gradient-to-br from-kerala-700 to-kerala-800 text-white rounded-card p-4 shadow-card">
              <Building2 className="w-6 h-6 mb-2 opacity-80" />
              <p className="font-semibold text-sm mb-1">Hiring Ayurveda Talent?</p>
              <p className="text-xs text-white/70 mb-3">Post your first job free. Reach BAMS doctors, therapists & specialists across India and Gulf.</p>
              <ul className="text-xs text-white/80 space-y-1 mb-3">
                <li className="flex items-start gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-amber-300 mt-0.5 flex-shrink-0" /> Verified doctor profiles</li>
                <li className="flex items-start gap-1.5"><Globe2 className="w-3.5 h-3.5 text-amber-300 mt-0.5 flex-shrink-0" /> DHA, DOH, MOH licensing</li>
                <li className="flex items-start gap-1.5"><Users className="w-3.5 h-3.5 text-amber-300 mt-0.5 flex-shrink-0" /> 18,000+ registered doctors</li>
              </ul>
              <Link href="/jobs/post"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-kerala-800 hover:bg-cream rounded font-bold text-xs">
                Post a Job Free <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

          </aside>
        </div>
      </div>

      {/* ââ FAQ section ââ */}
      <section className="mt-6 max-w-3xl mx-auto px-4">
        <h2 className="font-serif text-2xl text-ink mb-3">Frequently asked</h2>
        <div className="space-y-2">
          {[
            { q: 'How do I find Ayurveda jobs on AyurConnect?', a: 'Use the search bar + sidebar filters (job type, specialization, location, experience, salary). For ongoing alerts, create a job alert at /jobs/alerts so we email or WhatsApp matching jobs as they\'re posted.' },
            { q: 'Is AyurConnect free for doctors?', a: 'Yes â 100% free, forever. Candidates never pay. Job posting + employer subscriptions support the platform.' },
            { q: 'How do I apply for jobs abroad (Dubai, UAE, GCC)?', a: 'Each jurisdiction has its own licensing process. See /jobs/licensing for jurisdiction-by-jurisdiction guides on DHA, DOH, MOHAP, QCHP, SCFHS, etc.' },
            { q: 'What qualifications do I need?', a: 'BAMS is the minimum for most roles. MD/MS is required for specialist positions. International roles often need active license + Dataflow verification + clinical experience.' },
            { q: 'How does AI matching work?', a: 'When you complete your candidate profile and a job is posted, our matching engine scores jobs against your profile (specialization 25%, experience 15%, location 15%, salary 15%, qualification 10%, license 10%, language 5%, skills 5%) and surfaces top matches.' },
          ].map((f) => (
            <details key={f.q} className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
              <summary className="font-semibold text-ink cursor-pointer">{f.q}</summary>
              <p className="text-sm text-gray-700 mt-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* FAQPage JSON-LD schema */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org', '@type': 'FAQPage',
        mainEntity: [
          { q: 'How do I find Ayurveda jobs on AyurConnect?', a: 'Use the search bar + sidebar filters (job type, specialization, location, experience, salary). For ongoing alerts, create a job alert.' },
          { q: 'Is AyurConnect free for doctors?', a: '100% free, forever. Candidates never pay.' },
          { q: 'How do I apply for jobs abroad?', a: 'See /jobs/licensing for jurisdiction-by-jurisdiction guides on DHA, DOH, MOHAP, QCHP, SCFHS.' },
          { q: 'What qualifications do I need?', a: 'BAMS minimum. MD/MS for specialist roles. International roles often need active license + Dataflow verification + clinical experience.' },
          { q: 'How does AI matching work?', a: 'Matching engine scores jobs against your profile across specialization, experience, location, salary, qualification, license, language, skills.' },
        ].map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      }) }} />

      {/* Related pages strip */}
      <nav className="mt-8 max-w-4xl mx-auto px-4 bg-cream border border-kerala-100 rounded-card p-4 text-center">
        <p className="text-xs uppercase tracking-wider text-gray-500 font-semibold mb-2">More from AyurConnect Jobs</p>
        <div className="flex flex-wrap gap-2 justify-center text-xs">
          <Link href="/jobs/career-advisor" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">Career Advisor</Link>
          <Link href="/jobs/resume-builder" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">Resume Builder</Link>
          <Link href="/jobs/resume-score" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">AI Resume Score</Link>
          <Link href="/jobs/assessments" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">Skill Assessments</Link>
          <Link href="/jobs/interview-prep" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">Interview Prep</Link>
          <Link href="/jobs/career-paths" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">Career Paths</Link>
          <Link href="/jobs/insights" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">Market Insights</Link>
          <Link href="/jobs/licensing" className="px-3 py-1.5 bg-white border border-kerala-200 rounded-full hover:bg-kerala-50">Licensing Guides</Link>
        </div>
      </nav>

      <div className="mt-6 p-5 rounded-card bg-rose-50 border border-rose-100 max-w-2xl mx-auto text-center mb-8">
        <p className="font-serif text-xl text-rose-900">ð Gulf & International Roles</p>
        <p className="text-sm text-rose-800 mt-2">
          UAE, Qatar, Oman, Saudi, UK, US openings posted as we get them.
          <Link href="/sign-in" className="ml-1 text-rose-700 underline">Subscribe</Link> to get notified.
        </p>
      </div>
    </>
  )
}
