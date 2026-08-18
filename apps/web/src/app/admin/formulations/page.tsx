import Link from 'next/link'
import { redirect } from 'next/navigation'
import { headers as nextHeaders } from 'next/headers'
import { Pill, ExternalLink, Edit3, Search as SearchIcon, BookOpen } from 'lucide-react'
import { getServerSession } from '../../../lib/auth'
import { API_INTERNAL as API } from '../../../lib/server-fetch'

// Admin listing for the AyurvedaFormulation catalogue. Deliberately a
// simple read-only view (with a link to the public /formulary/<slug>
// page for spot-checking) — the model has NO moderation state, so
// this is a management-list surface, not an approval queue.
//
// Formulations are currently created via scripts/seed-formulations.ts
// (owner-verified batches). A full admin CRUD would need:
//   - POST/PATCH/DELETE endpoints on apps/api/src/routes/formulary.ts
//   - a form component + optimistic updates
// Neither exists yet; scoped out of this PR. Users landing here who
// need to add a formulation should use `pnpm formulations:seed`.

type Formulation = {
  id:            string
  slug:          string
  name:          string
  sanskritName:  string | null
  category:      string
  classicalText: string | null
  primaryUses:   string[]
  availability:  string | null
  createdAt:     string
  updatedAt:     string
}

const CATEGORY_LABEL: Record<string, string> = {
  guggulu:  'Guggulu',
  choornam: 'Choornam',
  kashaya:  'Kashayam',
  arishtam: 'Arishtam',
  asava:    'Asavam',
  taila:    'Taila',
  ghritam:  'Ghritam',
  lehyam:   'Lehyam',
  vati:     'Vati',
  rasa:     'Rasa',
}

async function fetchFormulations(cookie: string, category?: string): Promise<{ formulations: Formulation[]; total: number }> {
  const qs = new URLSearchParams({ limit: '200' })
  if (category) qs.set('category', category)
  try {
    const r = await fetch(`${API}/formulations?${qs.toString()}`, { headers: { cookie }, cache: 'no-store' })
    if (!r.ok) return { formulations: [], total: 0 }
    const d = await r.json() as { formulations?: Formulation[]; pagination?: { total?: number } }
    return {
      formulations: d.formulations ?? [],
      total:        d.pagination?.total ?? d.formulations?.length ?? 0,
    }
  } catch { return { formulations: [], total: 0 } }
}

export const metadata = {
  title: 'Formulations · Admin',
  robots: { index: false, follow: false },
}

export default async function AdminFormulationsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>
}) {
  const sess = await getServerSession()
  if (!sess) redirect('/sign-in?next=/admin/formulations')
  if (sess.user.role !== 'ADMIN') redirect('/dashboard')

  const { category = '', q = '' } = await searchParams
  const cookie = (await nextHeaders()).get('cookie') ?? ''
  const { formulations, total } = await fetchFormulations(cookie, category)

  // Client-side-ish filter on q (this page is server-rendered but query is small)
  const filtered = q
    ? formulations.filter((f) =>
        f.name.toLowerCase().includes(q.toLowerCase()) ||
        (f.sanskritName ?? '').toLowerCase().includes(q.toLowerCase()) ||
        f.slug.includes(q.toLowerCase()),
      )
    : formulations

  const byCategory = formulations.reduce<Record<string, number>>((acc, f) => {
    acc[f.category] = (acc[f.category] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[10px] uppercase tracking-wider text-kerala-700 font-semibold">Admin</p>
        <h1 className="font-serif text-2xl md:text-3xl text-ink inline-flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-kerala-700" /> Formulations
        </h1>
        <p className="text-sm text-muted mt-1">
          Classical Ayurvedic formulations catalogue — {total} total.
          Add more via <code className="bg-cream border border-kerala-100 rounded px-1.5 py-0.5 text-xs">pnpm formulations:seed</code>.
        </p>
      </header>

      {/* Category filter chips */}
      <section className="flex flex-wrap gap-2">
        <Link
          href="/admin/formulations"
          className={`px-3 py-1 rounded-md text-xs font-semibold border ${
            !category
              ? 'bg-kerala-700 text-white border-kerala-700'
              : 'bg-white text-gray-700 border-gray-200 hover:border-kerala-300'
          }`}
        >
          All ({total})
        </Link>
        {Object.keys(CATEGORY_LABEL).map((cat) => {
          const count = byCategory[cat] ?? 0
          if (count === 0 && category !== cat) return null
          return (
            <Link
              key={cat}
              href={`/admin/formulations?category=${cat}`}
              className={`px-3 py-1 rounded-md text-xs font-semibold border ${
                category === cat
                  ? 'bg-kerala-700 text-white border-kerala-700'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-kerala-300'
              }`}
            >
              {CATEGORY_LABEL[cat] ?? cat} ({count})
            </Link>
          )
        })}
      </section>

      {/* Search box (client-side filter via query param — full server re-render) */}
      <form action="/admin/formulations" className="relative max-w-md">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        {category && <input type="hidden" name="category" value={category} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search by name, sanskrit name, or slug…"
          className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-kerala-700 focus:border-kerala-700"
        />
      </form>

      {/* Table */}
      {filtered.length === 0 ? (
        <p className="text-gray-500 text-center py-8">
          {q || category
            ? 'No formulations match this filter.'
            : 'No formulations seeded yet. Run `pnpm formulations:seed` on the VPS.'}
        </p>
      ) : (
        <div className="bg-white rounded-card border border-gray-100 shadow-card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-cream/60 border-b border-gray-100">
              <tr className="text-left text-[11px] uppercase tracking-wider text-gray-600 font-semibold">
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Classical text</th>
                <th className="px-3 py-2 hidden md:table-cell">Uses</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((f) => (
                <tr key={f.id} className="hover:bg-cream/30">
                  <td className="px-3 py-2">
                    <div className="font-medium text-ink">{f.name}</div>
                    {f.sanskritName && <div className="text-xs text-gray-500">{f.sanskritName}</div>}
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-kerala-50 text-kerala-800 border border-kerala-100">
                      <Pill className="w-3 h-3" /> {CATEGORY_LABEL[f.category] ?? f.category}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-600 max-w-[220px] truncate" title={f.classicalText ?? ''}>
                    {f.classicalText ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-600 max-w-[280px] hidden md:table-cell">
                    {f.primaryUses?.slice(0, 3).join(', ') || '—'}
                    {f.primaryUses && f.primaryUses.length > 3 ? '…' : ''}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex items-center gap-2 text-xs">
                      <Link
                        href={`/formulary/${f.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-kerala-700 hover:text-kerala-900 font-semibold"
                        title="View public page"
                      >
                        View <ExternalLink className="w-3 h-3" />
                      </Link>
                      {/* Edit is a TODO — see file header. Placeholder styled as disabled. */}
                      <span
                        className="inline-flex items-center gap-1 text-gray-400 cursor-not-allowed"
                        title="Edit UI not yet built — edit via scripts/seed-formulations.ts on the VPS"
                      >
                        Edit <Edit3 className="w-3 h-3" />
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
