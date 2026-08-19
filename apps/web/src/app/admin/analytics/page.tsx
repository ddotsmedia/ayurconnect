'use client'

// Refactored 2026-08-03 (Phase 1 Zustand): all page state moved to
// apps/web/src/stores/{analyticsStore,filtersStore}.ts. This component
// now selects from stores and dispatches actions — zero local useState.

import { useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { Users, Stethoscope, Building2, Leaf, Calendar, Star, MessageSquare, ShieldAlert, RefreshCw, Loader2, TrendingDown } from 'lucide-react'
import {
  useAnalyticsStore, useFiltersStore,
  MIN_REFRESH_INTERVAL_MS, type FunnelStep,
} from '../../../stores'

const RANGE_LABELS = { '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days', 'all': 'All time' } as const

export default function AdminAnalyticsPage() {
  // Analytics store — data + loading + error + fetch action
  const data       = useAnalyticsStore((s) => s.data)
  const loading    = useAnalyticsStore((s) => s.loading)
  const err        = useAnalyticsStore((s) => s.error)
  const load       = useAnalyticsStore((s) => s.fetch)

  // Filters store — dateRange, autoRefresh, refreshInterval, setters
  const dateRange        = useFiltersStore((s) => s.dateRange)
  const setDateRange     = useFiltersStore((s) => s.setDateRange)
  const autoRefresh      = useFiltersStore((s) => s.autoRefresh)
  const setAutoRefresh   = useFiltersStore((s) => s.setAutoRefresh)
  const refreshInterval  = useFiltersStore((s) => s.refreshInterval)
  const setRefreshInterval = useFiltersStore((s) => s.setRefreshInterval)

  // Fetch on mount + whenever dateRange changes
  useEffect(() => { load(dateRange) }, [load, dateRange])

  // Auto-refresh — poll every `refreshInterval` ms while enabled.
  // Guards: cleared on unmount, on toggle-off, and on interval change.
  useEffect(() => {
    if (!autoRefresh) return
    const id = window.setInterval(() => load(dateRange), refreshInterval)
    return () => window.clearInterval(id)
  }, [autoRefresh, refreshInterval, dateRange, load])

  if (loading && !data) return <p className="text-gray-500"><Loader2 className="w-4 h-4 inline animate-spin mr-2" /> Loading…</p>
  if (err && !data) return <p className="p-3 rounded bg-red-50 border border-red-200 text-sm text-red-800">{err}</p>
  if (!data) return null

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Site analytics</h1>
          <p className="text-sm text-gray-500 mt-1">Live aggregates — {RANGE_LABELS[dateRange]}.</p>
        </div>
        {/* Toolbar — stacks below h1 on mobile via flex-wrap */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-md bg-white hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-kerala-500"
            aria-label="Date range"
          >
            {(Object.keys(RANGE_LABELS) as Array<keyof typeof RANGE_LABELS>).map((r) => (
              <option key={r} value={r}>{RANGE_LABELS[r]}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-gray-700 select-none">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-kerala-600"
            />
            Auto-refresh
          </label>
          {autoRefresh && (
            <select
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              aria-label="Refresh interval"
            >
              <option value={MIN_REFRESH_INTERVAL_MS}>every 15s</option>
              <option value={60_000}>every 1 min</option>
              <option value={5 * 60_000}>every 5 min</option>
              <option value={15 * 60_000}>every 15 min</option>
            </select>
          )}
          <button onClick={() => load(dateRange)} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border rounded-md bg-white hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </header>

      {/* Non-blocking error banner — shows above content when a refresh fails
          but we still have cached data. Different treatment from the fatal
          error above (which returns early). */}
      {err && data && (
        <div className="p-2 rounded bg-red-50 border border-red-200 text-xs text-red-800">
          Refresh failed — {err}. Showing previous data.
        </div>
      )}

      {/* Verification queue alert */}
      {(data.verificationQueue.doctors > 0 || data.verificationQueue.hospitals > 0) && (
        <a href="/admin/verify" className="block p-3 rounded-md bg-amber-50 border border-amber-200 text-sm text-amber-900 hover:bg-amber-100">
          <ShieldAlert className="w-4 h-4 inline mr-1" />
          {data.verificationQueue.doctors} doctor{data.verificationQueue.doctors === 1 ? '' : 's'}
          {' + '}
          {data.verificationQueue.hospitals} hospital{data.verificationQueue.hospitals === 1 ? '' : 's'}
          {' awaiting verification → click to review'}
        </a>
      )}

      {/* Headline counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Counter icon={Users}      label="Users"        value={data.headline.users}     sub={`+${data.headline.signups7} this week`} tone="indigo" />
        <Counter icon={Stethoscope} label="Doctors"     value={data.headline.doctors}   sub={`${data.verificationQueue.doctors} pending`} tone="kerala" />
        <Counter icon={Building2}  label="Hospitals"    value={data.headline.hospitals} sub={`${data.verificationQueue.hospitals} pending`} tone="blue" />
        <Counter icon={Leaf}       label="Herbs"        value={data.headline.herbs}     sub="indexed" tone="emerald" />
        <Counter icon={Calendar}   label="Appointments" value={data.headline.appts}     sub="lifetime" tone="amber" />
        <Counter icon={Star}       label="Reviews"      value={data.headline.reviews}   sub="lifetime" tone="rose" />
        <Counter icon={MessageSquare} label="Forum posts" value={data.headline.posts}   sub="lifetime" tone="purple" />
      </div>

      {/* Conversion funnel — visit → search → view → book → complete */}
      <Card title="Conversion funnel · last 30 days">
        <p className="text-xs text-muted -mt-2 mb-3">
          Distinct sessions per step. Step-over-step % shows where users drop off.
        </p>
        <Funnel steps={data.funnel} />
      </Card>

      {/* Charts row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Signups time series */}
        <Card title="Signups · last 30 days">
          {data.signupsByDay.length === 0
            ? <p className="text-sm text-gray-500">No signups yet.</p>
            : <SparkLine points={data.signupsByDay.map((p) => ({ x: p.day, y: p.count }))} stroke="#155228" fill="rgba(61,160,65,0.18)" />}
        </Card>

        {/* Users by role */}
        <Card title="Users by role">
          <PieChart slices={data.usersByRole.map((r, i) => ({ label: r.role, value: r.count, color: PIE_PALETTE[i % PIE_PALETTE.length] }))} />
        </Card>

        {/* Doctors by district */}
        <Card title="Doctors by district">
          <BarList items={data.doctorsByDistrict.map((d) => ({ label: d.district, value: d.count }))} max={10} />
        </Card>

        {/* Top searches */}
        <Card title="Top searches · last 30 days">
          {data.topSearches.length === 0
            ? <p className="text-sm text-gray-500">No searches yet — let it run for a few days.</p>
            : <BarList items={data.topSearches.map((s) => ({ label: s.term, value: s.count }))} max={10} />}
        </Card>

        {/* Events by name */}
        <Card title="Events · last 30 days">
          {data.eventsByName.length === 0
            ? <p className="text-sm text-gray-500">No events yet.</p>
            : <BarList items={data.eventsByName.slice(0, 12).map((e) => ({ label: e.name, value: e.count }))} max={12} />}
        </Card>

        {/* Appointments by status */}
        <Card title="Appointments by status">
          {data.apptsByStatus.length === 0
            ? <p className="text-sm text-gray-500">No appointments yet.</p>
            : <BarList items={data.apptsByStatus.map((a) => ({ label: a.status, value: a.count }))} max={10} />}
        </Card>
      </div>
    </div>
  )
}

// ─── Tiny inline chart components ────────────────────────────────────────
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="bg-white rounded-md border border-gray-100 shadow-sm p-5">
      <h3 className="font-semibold text-gray-900 mb-3 text-sm">{title}</h3>
      {children}
    </article>
  )
}

function Counter({ icon: Icon, label, value, sub, tone }: { icon: typeof Users; label: string; value: number; sub: string; tone: 'indigo' | 'kerala' | 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' }) {
  const TONE: Record<typeof tone, string> = {
    indigo:  'bg-indigo-50 text-indigo-700',
    kerala:  'bg-kerala-50 text-kerala-700',
    blue:    'bg-blue-50 text-blue-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber:   'bg-amber-50 text-amber-800',
    rose:    'bg-rose-50 text-rose-700',
    purple:  'bg-purple-50 text-purple-700',
  }
  return (
    <div className="bg-white rounded-md border border-gray-100 shadow-sm p-3">
      <div className={`w-8 h-8 rounded-md ${TONE[tone]} flex items-center justify-center mb-2`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="text-2xl font-serif text-gray-900 tabular-nums">{value.toLocaleString()}</div>
      <div className="text-[11px] text-gray-500 mt-0.5">{label}</div>
      <div className="text-[10px] text-gray-400">{sub}</div>
    </div>
  )
}

function BarList({ items, max }: { items: Array<{ label: string; value: number }>; max: number }) {
  const top = items.slice(0, max)
  if (top.length === 0) return <p className="text-xs text-gray-500">No data</p>
  // 28px per row + top/bottom padding — grows with row count, minimum 80px
  // so a 1-item chart doesn't collapse. Was a plain flex list before this
  // refactor (2026-08-19); Recharts adds tooltip on hover + animation +
  // proper axis rendering for wider mobile screens.
  const height = Math.max(top.length * 28, 80)
  return (
    <div style={{ width: '100%', height }} className="text-xs">
      <ResponsiveContainer>
        <BarChart data={top} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 4 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            width={128}
            tick={{ fontSize: 11, fill: '#374151' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(v) => [Number(v ?? 0).toLocaleString(), 'Count']}
            cursor={{ fill: 'rgba(21, 82, 40, 0.05)' }}
            contentStyle={{ fontSize: 12, borderRadius: 6, border: '1px solid #e5e7eb', padding: '4px 8px' }}
          />
          <Bar
            dataKey="value"
            fill="#155228"
            radius={[0, 4, 4, 0]}
            label={{ position: 'right', fontSize: 11, fill: '#4b5563', formatter: (v) => Number(v ?? 0).toLocaleString() }}
            isAnimationActive
            animationDuration={600}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const PIE_PALETTE = ['#155228', '#3da041', '#5fc063', '#d97706', '#7c3aed', '#1d4ed8', '#dc2626', '#0891b2']

function PieChart({ slices }: { slices: Array<{ label: string; value: number; color: string }> }) {
  const total = slices.reduce((a, s) => a + s.value, 0) || 1
  let acc = 0
  const r = 60, cx = 80, cy = 80
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 160 160" width="120" height="120" className="flex-shrink-0">
        {slices.map((s) => {
          const startAngle = (acc / total) * 2 * Math.PI - Math.PI / 2
          acc += s.value
          const endAngle   = (acc / total) * 2 * Math.PI - Math.PI / 2
          const x1 = cx + r * Math.cos(startAngle), y1 = cy + r * Math.sin(startAngle)
          const x2 = cx + r * Math.cos(endAngle),   y2 = cy + r * Math.sin(endAngle)
          const largeArc = endAngle - startAngle > Math.PI ? 1 : 0
          const path = `M${cx} ${cy} L${x1} ${y1} A${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`
          return <path key={s.label} d={path} fill={s.color} />
        })}
      </svg>
      <ul className="text-xs space-y-1">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm" style={{ background: s.color }} />
            <span className="text-gray-700">{s.label}</span>
            <span className="text-gray-500 tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Funnel({ steps }: { steps: FunnelStep[] }) {
  if (steps.length === 0 || steps[0].sessions === 0) {
    return <p className="text-sm text-gray-500">No traffic captured yet — events table is empty. Fire events from the frontend to populate this funnel.</p>
  }
  const top = steps[0].sessions
  return (
    <ol className="space-y-2">
      {steps.map((s, i) => {
        const widthPct = top > 0 ? Math.max(8, (s.sessions / top) * 100) : 0
        const dropFromPrev = s.conversionFromPrev === null ? null : 1 - s.conversionFromPrev
        return (
          <li key={s.step}>
            <div className="flex items-baseline justify-between text-xs mb-1">
              <span className="font-medium text-gray-800">
                <span className="text-gray-400 mr-1">{i + 1}.</span> {s.label}
              </span>
              <span className="tabular-nums text-gray-600">
                {s.sessions.toLocaleString()}
                {s.conversionFromTop !== null && i > 0 && (
                  <span className="text-[10px] text-gray-400 ml-2">{(s.conversionFromTop * 100).toFixed(1)}% of top</span>
                )}
              </span>
            </div>
            <div className="h-7 bg-gray-100 rounded overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-kerala-700 to-kerala-500 rounded transition-all"
                style={{ width: `${widthPct}%` }}
              />
            </div>
            {dropFromPrev !== null && dropFromPrev > 0 && (
              <div className="text-[10px] text-rose-600 mt-1 inline-flex items-center gap-1">
                <TrendingDown className="w-3 h-3" />
                {(dropFromPrev * 100).toFixed(1)}% drop from previous step
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function SparkLine({ points, stroke, fill }: { points: Array<{ x: string; y: number }>; stroke: string; fill: string }) {
  if (points.length < 2) return <p className="text-sm text-gray-500">Need at least 2 days of data.</p>
  const w = 320, h = 80, pad = 6
  const ys = points.map((p) => p.y)
  const ymax = Math.max(...ys, 1)
  const xStep = (w - pad * 2) / (points.length - 1)
  const coords = points.map((p, i) => ({ x: pad + i * xStep, y: h - pad - (p.y / ymax) * (h - pad * 2) }))
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)} ${h - pad} L${coords[0].x.toFixed(1)} ${h - pad} Z`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h}>
      <path d={areaPath} fill={fill} />
      <path d={linePath} stroke={stroke} strokeWidth={2} fill="none" />
      {coords.map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={2} fill={stroke} />)}
    </svg>
  )
}
