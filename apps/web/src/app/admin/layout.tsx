import Link from 'next/link'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import * as Sentry from '@sentry/nextjs'
import { getServerSession } from '../../lib/auth'
import { API_INTERNAL, srvFetch } from '../../lib/server-fetch'

const NAV: Array<{ href: string; label: string; group?: string }> = [
{ href: '/admin', label: 'Dashboard' },
{ href: '/admin/analytics', label: 'Analytics' },
{ href: '/admin/users', label: 'Users', group: 'people' },
{ href: '/admin/doctors', label: 'Doctors', group: 'directory' },
{ href: '/admin/verify', label: 'Approvals (CCIM queue)', group: 'directory' },
{ href: '/admin/verify-badges', label: 'Credential badges', group: 'directory' },
{ href: '/admin/import', label: 'Bulk import', group: 'directory' },
{ href: '/admin/hospitals', label: 'Hospitals', group: 'directory' },
{ href: '/admin/clinic-from-url', label: 'Add clinic from links', group: 'directory' },
{ href: '/admin/clinic-from-url/bulk', label: 'Add many clinics', group: 'directory' },
{ href: '/admin/herbs', label: 'Herbs', group: 'directory' },
{ href: '/admin/formulations', label: 'Formulations', group: 'directory' },
{ href: '/admin/colleges', label: 'Colleges', group: 'directory' },
{ href: '/admin/tourism', label: 'Tourism', group: 'directory' },
{ href: '/admin/jobs', label: 'Jobs', group: 'directory' },
{ href: '/admin/saved-jobs-report', label: 'Saved-jobs report', group: 'directory' },
{ href: '/admin/applications-report', label: 'Applications report', group: 'directory' },
{ href: '/admin/events', label: 'Events', group: 'content' },
{ href: '/admin/articles', label: 'Articles', group: 'content' },
{ href: '/admin/articles/categories', label: 'Article categories', group: 'content' },
{ href: '/admin/news', label: 'News', group: 'content' },
{ href: '/admin/health-tips', label: 'Health tips', group: 'content' },
{ href: '/admin/health-videos', label: 'Health videos', group: 'content' },
{ href: '/admin/testimonials', label: 'Stories of Healing', group: 'content' },
{ href: '/admin/amai', label: 'AMAI microsite', group: 'content' },
{ href: '/admin/forum', label: 'Forum', group: 'moderation' },
{ href: '/admin/reviews', label: 'Reviews', group: 'moderation' },
{ href: '/admin/leads', label: 'Leads / Enquiries', group: 'moderation' },
{ href: '/admin/consultation-requests', label: 'Consultation Requests', group: 'moderation' },
{ href: '/admin/whatsapp-messages', label: 'WhatsApp templates', group: 'config' },
{ href: '/admin/settings', label: 'Site settings', group: 'config' },
]

const GROUP_LABEL: Record<string, string> = {
people: 'PEOPLE',
directory: 'DIRECTORY',
content: 'CONTENT',
moderation: 'MODERATION',
config: 'CONFIGURATION',
}

type PendingCounts = { jobs: number; events: number; news: number; total: number }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
const sess = await getServerSession()
if (!sess) redirect('/sign-in?next=/admin')
Sentry.setUser({ id: sess.user.id, email: sess.user.email, role: sess.user.role })
if (sess.user.role !== 'ADMIN') {
return (
<div className="min-h-screen flex items-center justify-center p-8">
<div className="max-w-md text-center space-y-3">
<h1 className="text-2xl font-bold text-red-700">Forbidden</h1>
<p className="text-gray-700">
You&apos;re signed in as <strong>{sess.user.email}</strong> with role <code className="px-2 py-0.5 bg-gray-100 rounded">{sess.user.role}</code>.
Only ADMIN users can access this area.
</p>
<p className="text-sm text-gray-500">
To grant yourself admin: SSH into the VPS and run
<code className="block mt-2 p-2 bg-gray-100 text-left text-xs rounded">
docker exec -it ayurconnect-postgres psql -U ayurconnect -d ayurconnect{'{'}' '{'}'}
UPDATE &quot;User&quot; SET role=&apos;ADMIN&apos; WHERE email=&apos;{'{'}sess.user.email{'}'}&apos;;
</code>
</p>
<Link href="/" className="inline-block mt-4 text-kerala-700 hover:underline">← back to site</Link>
</div>
</div>
)
}

// Fetch pending counts for sidebar badges — forward session cookie so the
// admin-guarded endpoint authenticates. Non-fatal: layout still renders on failure.
let pending: PendingCounts = { jobs: 0, events: 0, news: 0, total: 0 }
try {
const reqHeaders = await headers()
const cookie = reqHeaders.get('cookie') ?? ''
const r = await srvFetch(`${API_INTERNAL}/admin/pending-counts`, {
headers: { cookie },
timeoutMs: 3000,
next: { revalidate: 60 },
} as RequestInit & { timeoutMs?: number })
if (r.ok) pending = await r.json() as PendingCounts
} catch { /* non-fatal — sidebar renders without badges */ }

// Badge map: href -> count of pending items
const badgeMap: Record<string, number> = {
'/admin/jobs': pending.jobs,
'/admin/events': pending.events,
'/admin/news': pending.news,
}

const groups = NAV.reduce<Record<string, typeof NAV>>((acc, item) => {
const k = item.group ?? '_top'
;(acc[k] ??= []).push(item)
return acc
}, {})

return (
<div className="min-h-screen bg-gray-50">
{/* Mobile sticky top bar */}
<div className="md:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-white border-b shadow-sm">
<Link href="/admin" className="font-bold text-kerala-800">
AyurConnect <span className="font-normal text-gray-500 text-sm">/ admin</span>
</Link>
<label htmlFor="admin-nav-toggle" className="cursor-pointer p-1.5 rounded hover:bg-gray-100 text-xl leading-none text-gray-600" aria-label="Open admin menu">
☰
</label>
</div>
<div className="md:flex md:min-h-screen">
<input id="admin-nav-toggle" type="checkbox" className="sr-only peer/nav" />
<aside className="hidden peer-checked/nav:block md:block w-full md:w-60 md:border-r md:border-b-0 border-b bg-white px-4 py-4 md:py-6 md:sticky md:top-0 md:self-start md:h-screen md:overflow-y-auto shrink-0">
<Link href="/admin" className="hidden md:block mb-6 text-lg font-bold text-kerala-800">
AyurConnect <span className="text-gray-500 font-normal">/ admin</span>
</Link>
{pending.total > 0 && (
<div className="mb-4 px-2 py-1.5 bg-red-50 border border-red-200 rounded text-xs text-red-700 font-medium">
{pending.total} item{pending.total !== 1 ? 's' : ''} need{pending.total === 1 ? 's' : ''} approval
</div>
)}
<nav className="space-y-5 text-sm max-h-[65vh] overflow-y-auto md:max-h-none md:overflow-visible">
{groups._top?.map((it) => (
<Link key={it.href} href={it.href} className="block px-2 py-1.5 rounded hover:bg-kerala-50 text-gray-800">
{it.label}
</Link>
))}
{Object.entries(groups)
.filter(([k]) => k !== '_top')
.map(([k, items]) => (
<div key={k}>
<div className="px-2 mb-1.5 text-[11px] tracking-wider text-gray-400 font-semibold">{GROUP_LABEL[k] ?? k}</div>
<div className="space-y-0.5">
{items.map((it) => {
const badge = badgeMap[it.href] ?? 0
return (
<Link key={it.href} href={it.href} className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-kerala-50 text-gray-800">
<span>{it.label}</span>
{badge > 0 && (
<span className="ml-auto flex-shrink-0 min-w-[18px] h-[18px] flex items-center justify-center px-1 bg-red-500 text-white text-[10px] rounded-full font-bold leading-none">
{badge > 99 ? '99+' : badge}
</span>
)}
</Link>
)
})}
</div>
</div>
))}
</nav>
<div className="mt-8 pt-4 border-t text-xs text-gray-500 space-y-1">
<div className="font-medium text-gray-800 truncate">{sess.user.name || sess.user.email}</div>
<div className="truncate">{sess.user.email}</div>
<div>role: <span className="text-kerala-700 font-mono">{sess.user.role}</span></div>
<Link href="/" className="block mt-2 text-kerala-700 hover:underline">← public site</Link>
</div>
</aside>
<main className="flex-1 p-4 md:p-8 md:max-w-6xl overflow-hidden">{children}</main>
</div>
</div>
)
}
