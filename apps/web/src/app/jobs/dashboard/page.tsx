import Link from 'next/link'
import { redirect } from 'next/navigation'
import { headers as nextHeaders } from 'next/headers'
import { Briefcase, FileText, CheckCircle2, Plus, ExternalLink, Calendar, MapPin } from 'lucide-react'
import { getServerSession } from '../../../lib/auth'
import { API_INTERNAL } from '../../../lib/server-fetch'

export const metadata = { 
  title: 'My Jobs Dashboard | AyurConnect', 
  robots: { index: false, follow: false } 
}
export const dynamic = 'force-dynamic'

type Job = {
  id: string
  title: string
  description: string
  location: string | null
  status: 'active' | 'pending' | 'rejected'
  createdAt: string
  _count?: { applications: number }
  applicationCount?: number
}

type Application = {
  id: string
  jobId: string
  status: string
  appliedAt?: string
  createdAt?: string
}

async function fetchUserJobs(cookie: string): Promise<Job[]> {
  try {
    const res = await fetch(`${API_INTERNAL}/jobs-portal/jobs/mine`, { 
      headers: { cookie }, 
      cache: 'no-store' 
    })
    if (!res.ok) return []
    const data = await res.json() as { jobs?: Job[] }
    return data.jobs ?? []
  } catch { 
    return [] 
  }
}

async function fetchUserApplications(cookie: string): Promise<Application[]> {
  try {
    const res = await fetch(`${API_INTERNAL}/jobs-portal/applications`, { 
      headers: { cookie }, 
      cache: 'no-store' 
    })
    if (!res.ok) return []
    return res.json() as Promise<Application[]>
  } catch { 
    return [] 
  }
}

export default async function JobsDashboardPage() {
  const sess = await getServerSession()
  if (!sess) redirect('/sign-in?redirect=/jobs/dashboard')

  const h = await nextHeaders()
  const cookie = h.get('cookie') ?? ''
  
  const [userJobs, userApplications] = await Promise.all([
    fetchUserJobs(cookie),
    fetchUserApplications(cookie),
  ])

  const activeJobs = userJobs.filter(j => j.status === 'active').length
  const pendingJobs = userJobs.filter(j => j.status === 'pending').length
  const totalApplications = userApplications.length

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl space-y-6">
      {/* Header */}
      <header className="bg-gradient-to-br from-kerala-700 to-kerala-800 text-white rounded-card p-6 shadow-cardLg">
        <p className="text-[10px] uppercase tracking-wider opacity-80">Welcome back</p>
        <h1 className="font-serif text-2xl md:text-3xl mt-1">My Jobs Dashboard</h1>
        <p className="text-sm text-white/85 mt-1">Manage your job postings and applications</p>
      </header>

      {/* Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={Briefcase} label="Active posts" value={activeJobs} />
        <Stat icon={FileText} label="Pending review" value={pendingJobs} />
        <Stat icon={CheckCircle2} label="Applications" value={totalApplications} />
        <Stat icon={Plus} label="Total posted" value={userJobs.length} />
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Link href="/job/create" className="bg-white border border-gray-100 rounded-card p-4 shadow-card hover:shadow-cardLg hover:border-kerala-300 transition-all text-sm font-semibold text-ink">
          <Plus className="w-4 h-4 text-kerala-700 mb-2" />
          Post a Job (Quick)
        </Link>
        <Link href="/jobs/employers/post" className="bg-white border border-gray-100 rounded-card p-4 shadow-card hover:shadow-cardLg hover:border-kerala-300 transition-all text-sm font-semibold text-ink">
          <FileText className="w-4 h-4 text-kerala-700 mb-2" />
          Full Job Form
        </Link>
        <Link href="/jobs" className="bg-white border border-gray-100 rounded-card p-4 shadow-card hover:shadow-cardLg hover:border-kerala-300 transition-all text-sm font-semibold text-ink">
          <ExternalLink className="w-4 h-4 text-kerala-700 mb-2" />
          Browse Jobs
        </Link>
      </section>

      {/* My Posted Jobs */}
      <article className="bg-white border border-gray-100 rounded-card p-6 shadow-card">
        <h2 className="font-serif text-lg text-ink inline-flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-kerala-700" />
          My Posted Jobs
        </h2>
        <p className="text-xs text-gray-600 mt-0.5">{userJobs.length} total jobs posted</p>
        
        {userJobs.length === 0 ? (
          <div className="mt-4 text-center py-8 border border-dashed border-gray-200 rounded-lg">
            <Briefcase className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No jobs posted yet</p>
            <Link href="/job/create" className="mt-2 inline-block text-sm text-kerala-700 hover:underline font-semibold">
              Post your first job →
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100">
            {userJobs.map((job) => (
              <li key={job.id} className="py-3 flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <Link href={`/jobs/${job.id}`} className="font-semibold text-ink hover:text-kerala-700 text-sm leading-snug">
                    {job.title}
                  </Link>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-gray-600">
                    {job.location && (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="w-3 h-3" /> {job.location}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5">
                      <Calendar className="w-3 h-3" /> {new Date(job.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </span>
                    {(job._count?.applications ?? job.applicationCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-kerala-700">
                        <CheckCircle2 className="w-3 h-3" /> {job._count?.applications ?? job.applicationCount} applications
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-[10px] px-2 py-1 rounded-full font-semibold ${
                    job.status === 'active' ? 'bg-emerald-50 text-emerald-700' :
                    job.status === 'pending' ? 'bg-amber-50 text-amber-700' :
                    'bg-red-50 text-red-700'
                  }`}>
                    {job.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>

      {/* My Applications */}
      <article className="bg-white border border-gray-100 rounded-card p-6 shadow-card">
        <h2 className="font-serif text-lg text-ink inline-flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-kerala-700" />
          My Applications
        </h2>
        <p className="text-xs text-gray-600 mt-0.5">{userApplications.length} total applications</p>
        
        {userApplications.length === 0 ? (
          <div className="mt-4 text-center py-8 border border-dashed border-gray-200 rounded-lg">
            <CheckCircle2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No applications yet</p>
            <Link href="/jobs" className="mt-2 inline-block text-sm text-kerala-700 hover:underline font-semibold">
              Browse and apply for jobs →
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100">
            {userApplications.map((app) => (
              <li key={app.id} className="py-3 flex items-center justify-between gap-3">
                <Link href={`/jobs/${app.jobId}`} className="flex-1 text-sm font-semibold text-ink hover:text-kerala-700">
                  View job →
                </Link>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <p className="text-[11px] text-gray-600">
                    {new Date(app.appliedAt || app.createdAt || '').toLocaleDateString('en-GB')}
                  </p>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">
                    {app.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>

      {/* Help Section */}
      <section className="bg-blue-50 border border-blue-200 rounded-card p-4 text-center">
        <p className="text-sm text-blue-900">
          Need help? <Link href="/jobs/career-advisor" className="font-semibold hover:underline">Ask our AI Career Advisor →</Link>
        </p>
      </section>
    </div>
  )
}

function Stat({ icon: I, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
  return (
    <article className="bg-white border border-gray-100 rounded-card p-4 shadow-card">
      <I className="w-5 h-5 mb-1 text-kerala-700" />
      <p className="text-[10px] uppercase tracking-wider text-gray-600">{label}</p>
      <p className="text-2xl font-bold text-ink">{value}</p>
    </article>
  )
}
