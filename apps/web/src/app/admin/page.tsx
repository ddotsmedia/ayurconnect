import Link from 'next/link'
import { headers as nextHeaders } from 'next/headers'
import { API_INTERNAL as API } from '../../lib/server-fetch'

type StatsResponse = {
  counts: Record<string, number>
}

type QueueCounts = {
  doctors: { pending: number; needsInfo: number; flagged: number; total: number; oldestWaitingDays?: number }
  hospitals: { pending: number; needsInfo: number; flagged: number; total: number; oldestWaitingDays?: number }
}

type PendingCounts = { jobs: number; events: number; news: number; total: number }

const TILES: Array<{ key: string; label: string; href?: string }> = [
  { key: 'users',        label: 'Users',               href: '/admin/users' },
  { key: 'doctors',      label: 'Doctors',              href: '/admin/doctors' },
  { key: 'hospitals',    label: 'Hospitals',            href: '/admin/hospitals' },
  { key: 'herbs',        label: 'Herbs',                href: '/admin/herbs' },
  { key: 'colleges',     label: 'Colleges',             href: '/admin/colleges' },
  { key: 'tourism',      label: 'Tourism packages',     href: '/admin/tourism' },
  { key: 'jobs',         label: 'Jobs',                 href: '/admin/jobs' },
  { key: 'articles',     label: 'Knowledge articles',   href: '/admin/articles' },
  { key: 'posts',        label: 'Forum posts',          href: '/admin/forum' },
  { key: 'comments',     label: 'Forum comments',   href: '/admin/forum' },
  { key: 'reviews',      label: 'Reviews',              href: '/admin/reviews' },
  { key: 'appointments', label: 'Appointments',          href: '/admin/appointments' },
  { key: 'sessions',     label: 'Active sessions',       href: '/admin/sessions' },
]

export default async function AdminDashboard() {
  const cookie = (await nextHeaders()).get('cookie') ?? ''
  let counts: Record<string, number> = {}
  let queueCounts: QueueCounts | null = null
  let pendingCounts: PendingCounts = { jobs: 0, events: 0, news: 0, total: 0 }
  let error: string | null = null
  try {
    const [statsRes, queueRes, pendingRes] = await Promise.all([
      fetch(`${API}/admin/stats`, { headers: { cookie }, cache: 'no-store' }),
      fetch(`${API}/hospitals/_admin/queue-counts`, { headers: { cookie }, cache: 'no-store' }),
      fetch(`${API}/admin/pending-counts`, { headers: { cookie }, cache: 'no-store' }),
    ])
    if (statsRes.ok) counts = ((await statsRes.json()) as StatsResponse).counts
    else error = `${statsRes.status} ${statsRes.statusText}`
    if (queueRes.ok) queueCounts = (await queueRes.json()) as QueueCounts
    if (pendingRes.ok) pendingCounts = (await pendingRes.json()) as PendingCounts
  } catch (e) {
    error = String(e)
  }

  const totalNeedsAction = queueCounts
    ? queueCounts.doctors.total + queueCounts.hospitals.total
    : 0

  const oldestWaitDays = queueCounts
    ? Math.max(queueCounts.doctors.oldestWaitingDays ?? 0, queueCounts.hospitals.oldestWaitingDays ?? 0)
    : 0

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-gray-600 mt-1">Live counts across the platform.</p>
      </header>

      {error && <div className="p-3 rounded bg-red-50 text-red-800 text-sm">stats fetch failed: {error}</div>}

      {/* Approval queue spotlight shows only when there is something to action */}
      {queueCounts && totalNeedsAction > 0 && (
                <section className="p-5 rounded-lg border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-white">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-xl font-bold text-amber-900">
                  {totalNeedsAction} record{totalNeedsAction === 1 ? '' : 's'} need your review
                </h2>
                {oldestWaitDays >= 7 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                    ⏰ Oldest: {oldestWaitDays}d waiting
                  </span>
                )}
              </div>
              <p className="text-sm text-amber-800 mt-1">
                Approve, request more info, flag, or decline. Owner users get notified automatically.
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {queueCounts.doctors.pending > 0 && (
                  <Link href="/admin/verify?resource=doctors&status=pending" className="px-2.5 py-1 bg-amber-100 text-amber-900 rounded-full font-semibold hover:bg-amber-200 transition-colors">
                    {queueCounts.doctors.pending} doctor{queueCounts.doctors.pending === 1 ? '' : 's'} pending
                  </Link>
                )}
                {queueCounts.doctors.needsInfo > 0 && (
                  <Link href="/admin/verify?resource=doctors&status=needs-info" className="px-2.5 py-1 bg-blue-100 text-blue-900 rounded-full font-semibold hover:bg-blue-200 transition-colors">
                    {queueCounts.doctors.needsInfo} doctor{queueCounts.doctors.needsInfo === 1 ? '' : 's'} needs info
                  </Link>
                )}
                {queueCounts.doctors.flagged > 0 && (
                  <Link href="/admin/verify?resource=doctors&status=flagged" className="px-2.5 py-1 bg-red-100 text-red-900 rounded-full font-semibold hover:bg-red-200 transition-colors">
                    {queueCounts.doctors.flagged} doctor{queueCounts.doctors.flagged === 1 ? '' : 's'} flagged
                  </Link>
                )}
                {queueCounts.hospitals.pending > 0 && (
                  <Link href="/admin/verify?resource=hospitals&status=pending" className="px-2.5 py-1 bg-amber-100 text-amber-900 rounded-full font-semibold hover:bg-amber-200 transition-colors">
                    {queueCounts.hospitals.pending} hospital{queueCounts.hospitals.pending === 1 ? '' : 's'} pending
                  </Link>
                )}
                {queueCounts.hospitals.needsInfo > 0 && (
                  <Link href="/admin/verify?resource=hospitals&status=needs-info" className="px-2.5 py-1 bg-blue-100 text-blue-900 rounded-full font-semibold hover:bg-blue-200 transition-colors">
                    {queueCounts.hospitals.needsInfo} hospital{queueCounts.hospitals.needsInfo === 1 ? '' : 's'} needs info
                  </Link>
                )}
                {queueCounts.hospitals.flagged > 0 && (
                  <Link href="/admin/verify?resource=hospitals&status=flagged" className="px-2.5 py-1 bg-red-100 text-red-900 rounded-full font-semibold hover:bg-red-200 transition-colors">
                    {queueCounts.hospitals.flagged} hospital{queueCounts.hospitals.flagged === 1 ? '' : 's'} flagged
                  </Link>
                )}
              </div>
            </div>
            <Link
              href="/admin/verify"
              className="shrink-0 px-4 py-2 bg-amber-700 text-white rounded-lg text-sm font-semibold hover:bg-amber-800 transition-colors whitespace-nowrap"
            >
              Review all →
            </Link>
          </div>
        </section>
      )}

      {pendingCounts.total > 0 && (
        <section className="p-5 rounded-lg border-2 border-orange-300 bg-gradient-to-br from-orange-50 to-white">
          <h2 className="text-xl font-bold text-orange-900 mb-1">
            {pendingCounts.total} content item{pendingCounts.total === 1 ? '' : 's'} need approval
          </h2>
          <p className="text-sm text-orange-800 mb-3">New submissions waiting for you to approve or reject before they go public.</p>
          <div className="flex flex-wrap gap-2 text-xs">
            {pendingCounts.jobs > 0 && (
              <Link href="/admin/jobs" className="px-3 py-1.5 bg-orange-100 text-orange-900 rounded-full font-semibold hover:bg-orange-200 transition-colors">
                {pendingCounts.jobs} job{pendingCounts.jobs === 1 ? '' : 's'} pending
              </Link>
            )}
            {pendingCounts.events > 0 && (
              <Link href="/admin/events" className="px-3 py-1.5 bg-orange-100 text-orange-900 rounded-full font-semibold hover:bg-orange-200 transition-colors">
                {pendingCounts.events} event{pendingCounts.events === 1 ? '' : 's'} pending
              </Link>
            )}
            {pendingCounts.news > 0 && (
              <Link href="/admin/news" className="px-3 py-1.5 bg-orange-100 text-orange-900 rounded-full font-semibold hover:bg-orange-200 transition-colors">
                {pendingCounts.news} news item{pendingCounts.news === 1 ? '' : 's'} pending
              </Link>
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {TILES.map((tile) => {
          const value = counts[tile.key] ?? 0
          const Card = (
            <div className="p-5 bg-white rounded-lg border hover:shadow-md hover:ring-2 hover:ring-green-200 transition-all h-full">
              <div className="text-3xl font-bold text-green-800">{value.toLocaleString()}</div>
              <div className="text-sm text-gray-600 mt-1">{tile.label}</div>
            </div>
          )
          return tile.href ? (
            <Link key={tile.key} href={tile.href} className="block cursor-pointer">{Card}</Link>
          ) : (
            <div key={tile.key}>{Card}</div>
          )
        })}
      </div>
    </div>
  )
}
