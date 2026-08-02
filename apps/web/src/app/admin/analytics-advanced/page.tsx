'use client'

// Advanced admin analytics dashboard. Reads from GET /api/admin/analytics/advanced
// (backend at apps/api/src/routes/admin-analytics.ts). Real numbers from Prisma
// for the metrics we can compute today (users, doctors, hospitals, appointments,
// signup trends, retention). Metrics that need event-tracking infrastructure
// (pageviews, session duration, bounce rate, top-of-funnel conversion) are
// returned as zeros + advertised in `_stubbedMetrics`; those cards render
// with a muted state so the dashboard is honestly "ready to integrate".

import { useCallback, useEffect, useState } from 'react'
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { Download, RefreshCw, Loader2, Info } from 'lucide-react'

type Range = 'week' | 'month' | 'quarter' | 'year'
type Bucket = { date: string; count: number }
type CompletionBucket = { date: string; rate: number }

type AdvancedAnalytics = {
  range: Range
  days: number
  headline: { users: number; doctors: number; hospitals: number; appointments: number }
  trends: {
    userSignups:         Bucket[]
    doctorRegistrations: Bucket[]
    appointmentBookings: Bucket[]
    consultationCompletion: CompletionBucket[]
  }
  completionRate: number
  retention: { day1: number; day7: number; day30: number }
  cohortSize: number
  conversionMetrics: {
    visitToSearch:      number
    searchToView:       number
    viewToBooking:      number
    bookingToCompletion: number
  }
  userBehavior: {
    topPages:            Array<{ page: string; views: number }>
    avgSessionDuration:  number
    bounceRate:          number
  }
  _stubbedMetrics: string[]
}

const RANGE_LABEL: Record<Range, string> = {
  week:    'Last 7 days',
  month:   'Last 30 days',
  quarter: 'Last 90 days',
  year:    'Last 12 months',
}

export default function AdvancedAnalyticsPage() {
  const [data,    setData]    = useState<AdvancedAnalytics | null>(null)
  const [range,   setRange]   = useState<Range>('month')
  const [loading, setLoading] = useState(true)
  const [err,     setErr]     = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setErr(null)
    try {
      const res = await fetch(`/api/admin/analytics/advanced?range=${range}`, {
        credentials: 'include',
        signal: AbortSignal.timeout(15_000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData(await res.json() as AdvancedAnalytics)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => { load() }, [load])

  function exportCsv() {
    if (!data) return
    const csv = buildCsv(data)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `analytics-${range}-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const isStubbed = (path: string) => data?._stubbedMetrics.includes(path) ?? false

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Advanced Analytics</h1>
          <p className="text-sm text-gray-600 mt-1">
            Real-time signups, retention, and conversion metrics — {RANGE_LABEL[range]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as Range)}
            className="px-3 py-2 text-sm border border-gray-200 rounded-md bg-white hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-kerala-500"
            aria-label="Date range"
          >
            {(['week', 'month', 'quarter', 'year'] as const).map((r) => (
              <option key={r} value={r}>{RANGE_LABEL[r]}</option>
            ))}
          </select>
          <button
            type="button" onClick={load} disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 rounded-md bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button" onClick={exportCsv} disabled={!data}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-kerala-700 hover:bg-kerala-800 text-white rounded-md disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </header>

      {/* stubbed-metrics notice */}
      {data && data._stubbedMetrics.length > 0 && (
        <div className="flex items-start gap-2 p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <strong>{data._stubbedMetrics.length} metrics</strong> below are shown at 0 because they require
            page-view / session-event tracking that isn&apos;t wired up yet
            ({data._stubbedMetrics.join(', ')}). Everything else is real data from the database.
          </div>
        </div>
      )}

      {err && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
          Failed to load analytics — {err}
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-kerala-600" />
        </div>
      )}

      {data && (
        <>
          {/* ─── Headline metric cards ─────────────────────────────── */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricCard label="Total users"        value={data.headline.users} />
            <MetricCard label="Verified doctors"   value={data.headline.doctors} />
            <MetricCard label="Listed hospitals"   value={data.headline.hospitals} />
            <MetricCard label="Appointments"       value={data.headline.appointments} />
          </section>

          {/* ─── Trend charts ──────────────────────────────────────── */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <TrendCard title="User signups" data={data.trends.userSignups} color="#155228" />
            <TrendCard title="Doctor registrations" data={data.trends.doctorRegistrations} color="#3da041" />
            <TrendCard title="Appointment bookings" data={data.trends.appointmentBookings} color="#d97706" />
          </section>

          {/* ─── Completion rate + retention side-by-side ─────────── */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-md border border-gray-100 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-700 mb-1">Consultation completion rate</h3>
              <p className="text-xs text-gray-500 mb-3">Completed / all appointments in the window</p>
              <div className="text-4xl font-bold text-kerala-700">
                {(data.completionRate * 100).toFixed(1)}%
              </div>
              <div className="mt-4">
                <ResponsiveContainer width="100%" height={80}>
                  <LineChart data={data.trends.consultationCompletion}>
                    <YAxis hide domain={[0, 100]} />
                    <Line type="monotone" dataKey="rate" stroke="#155228" strokeWidth={2} dot={false} />
                    <Tooltip formatter={(v) => `${(v as number).toFixed(1)}%`} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-md border border-gray-100 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-700 mb-1">User retention</h3>
              <p className="text-xs text-gray-500 mb-3">
                Users active on days 1 / 7 / 30 after signup
                {data.cohortSize > 0 && <span className="text-gray-400"> · cohort n={data.cohortSize}</span>}
              </p>
              <div className="space-y-3">
                <RetentionBar label="Day 1"  rate={data.retention.day1}  cohort={data.cohortSize} />
                <RetentionBar label="Day 7"  rate={data.retention.day7}  cohort={data.cohortSize} />
                <RetentionBar label="Day 30" rate={data.retention.day30} cohort={data.cohortSize} />
              </div>
            </div>
          </section>

          {/* ─── Session + funnel + top pages (mostly stubbed) ─────── */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <StubbedCard title="Avg session duration"  path="userBehavior.avgSessionDuration" isStubbed={isStubbed('userBehavior.avgSessionDuration')} value={`${data.userBehavior.avgSessionDuration.toFixed(1)}m`} />
            <StubbedCard title="Bounce rate"           path="userBehavior.bounceRate"         isStubbed={isStubbed('userBehavior.bounceRate')}         value={`${(data.userBehavior.bounceRate * 100).toFixed(1)}%`} />
            <div className={`bg-white rounded-md border border-gray-100 p-5 shadow-sm ${isStubbed('userBehavior.topPages') ? 'opacity-60' : ''}`}>
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Top pages</h3>
              {data.userBehavior.topPages.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No pageview data yet — requires tracking wiring.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {data.userBehavior.topPages.slice(0, 5).map((p) => (
                    <li key={p.page} className="flex justify-between">
                      <span className="text-gray-700 truncate">{p.page}</span>
                      <span className="text-gray-500 font-mono">{p.views.toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="bg-white rounded-md border border-gray-100 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Conversion funnel</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <FunnelStep label="Visit → Search"    rate={data.conversionMetrics.visitToSearch}      stubbed={isStubbed('conversionMetrics.visitToSearch')} />
              <FunnelStep label="Search → View"     rate={data.conversionMetrics.searchToView}       stubbed={isStubbed('conversionMetrics.searchToView')} />
              <FunnelStep label="View → Book"       rate={data.conversionMetrics.viewToBooking}      stubbed={isStubbed('conversionMetrics.viewToBooking')} />
              <FunnelStep label="Book → Complete"   rate={data.conversionMetrics.bookingToCompletion} stubbed={false} />
            </div>
          </section>
        </>
      )}
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-md border border-gray-100 p-4 shadow-sm">
      <div className="text-xs uppercase tracking-wider text-gray-500 font-semibold">{label}</div>
      <div className="text-2xl md:text-3xl font-bold text-ink mt-1">{value.toLocaleString()}</div>
    </div>
  )
}

function TrendCard({ title, data, color }: { title: string; data: Bucket[]; color: string }) {
  const id = `grad-${title.replace(/\s+/g, '-')}`
  return (
    <div className="bg-white rounded-md border border-gray-100 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>
      {data.length === 0 ? (
        <div className="h-[180px] flex items-center justify-center text-xs text-gray-400">No data for this range.</div>
      ) : (
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={data}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={color} stopOpacity={0.35} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="#9ca3af" />
            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} stroke="#9ca3af" width={30} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
            <Area type="monotone" dataKey="count" stroke={color} strokeWidth={2} fill={`url(#${id})`} />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}

function RetentionBar({ label, rate, cohort }: { label: string; rate: number; cohort: number }) {
  const pct = cohort > 0 ? rate * 100 : 0
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-700 font-medium">{label}</span>
        <span className="text-gray-600 font-mono">{pct.toFixed(1)}%</span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
        <div className="bg-kerala-600 h-2 rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  )
}

function StubbedCard({ title, path, isStubbed, value }: { title: string; path: string; isStubbed: boolean; value: string }) {
  return (
    <div className={`bg-white rounded-md border border-gray-100 p-5 shadow-sm ${isStubbed ? 'opacity-60' : ''}`}>
      <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
      <div className="text-3xl font-bold text-ink mt-2">{value}</div>
      {isStubbed && <p className="text-[11px] text-gray-400 mt-2 italic">Requires event tracking — not yet wired.</p>}
      {!isStubbed && <p className="text-[11px] text-gray-500 mt-2 font-mono">{path}</p>}
    </div>
  )
}

function FunnelStep({ label, rate, stubbed }: { label: string; rate: number; stubbed: boolean }) {
  return (
    <div className={stubbed ? 'opacity-60' : ''}>
      <div className="text-3xl font-bold text-kerala-700">{(rate * 100).toFixed(1)}%</div>
      <div className="text-xs text-gray-600 mt-1">{label}</div>
      {stubbed && <div className="text-[10px] text-gray-400 mt-0.5 italic">stubbed</div>}
    </div>
  )
}

// ─── CSV export ───────────────────────────────────────────────────────

function buildCsv(data: AdvancedAnalytics): string {
  const q = (s: unknown) => `"${String(s).replace(/"/g, '""')}"`
  const lines: string[] = []
  lines.push('AyurConnect — Advanced Analytics Export')
  lines.push(`Range,${q(data.range)},Days,${data.days},Exported,${q(new Date().toISOString())}`)
  lines.push('')
  lines.push('Headline metrics')
  lines.push('metric,value')
  lines.push(`Users,${data.headline.users}`)
  lines.push(`Doctors,${data.headline.doctors}`)
  lines.push(`Hospitals,${data.headline.hospitals}`)
  lines.push(`Appointments,${data.headline.appointments}`)
  lines.push('')
  lines.push('User signups')
  lines.push('date,count')
  data.trends.userSignups.forEach((r) => lines.push(`${r.date},${r.count}`))
  lines.push('')
  lines.push('Doctor registrations')
  lines.push('date,count')
  data.trends.doctorRegistrations.forEach((r) => lines.push(`${r.date},${r.count}`))
  lines.push('')
  lines.push('Appointment bookings')
  lines.push('date,count')
  data.trends.appointmentBookings.forEach((r) => lines.push(`${r.date},${r.count}`))
  lines.push('')
  lines.push('Retention (cohort size shown)')
  lines.push(`Cohort size,${data.cohortSize}`)
  lines.push(`Day 1,${(data.retention.day1 * 100).toFixed(2)}%`)
  lines.push(`Day 7,${(data.retention.day7 * 100).toFixed(2)}%`)
  lines.push(`Day 30,${(data.retention.day30 * 100).toFixed(2)}%`)
  lines.push('')
  lines.push('Completion rate')
  lines.push(`Consultation completion,${(data.completionRate * 100).toFixed(2)}%`)
  lines.push('')
  lines.push('Stubbed metrics — need event tracking (currently 0)')
  data._stubbedMetrics.forEach((m) => lines.push(m))
  return lines.join('\n')
}
