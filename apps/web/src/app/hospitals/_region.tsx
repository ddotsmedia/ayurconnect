import Link from '../../components/quiet-link'
import { GradientHero } from '@ayurconnect/ui'
import { API_INTERNAL as API } from '../../lib/server-fetch'
import { KERALA_DISTRICTS } from '../../lib/data/jobs'
import { Breadcrumbs } from '../../components/Breadcrumbs'
import { HospitalListing, type Hospital } from './_listing'

const EMIRATES = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
const TYPES = [['clinic', 'Clinics'], ['hospital', 'Hospitals'], ['panchakarma', 'Panchakarma centres'], ['wellness', 'Wellness resorts']] as const

export type Region = 'kerala' | 'uae'
export type RegionParams = Promise<{ area?: string; type?: string; q?: string }>

const REGIONS = {
  kerala: {
    query: 'country=IN&limit=500', areas: KERALA_DISTRICTS as readonly string[], areaLabel: 'District',
    title: 'Ayurveda Hospitals & Clinics in Kerala',
    intro: 'Hospitals, clinics and Panchakarma centres across all 14 districts.',
  },
  uae: {
    query: 'country=AE&limit=500', areas: EMIRATES as readonly string[], areaLabel: 'Emirate',
    title: 'Ayurveda Clinics in the UAE',
    intro: 'Ayurveda clinics and wellness centres across the seven emirates.',
  },
}

const same = (a: string | null | undefined, b: string) => (a ?? '').trim().toLowerCase() === b.toLowerCase()
const inArea = (h: Hospital, area: string) => same(h.state, area) || same(h.district, area)

async function fetchRegion(region: Region): Promise<Hospital[]> {
  try {
    const res = await fetch(`${API}/hospitals?${REGIONS[region].query}`, { next: { revalidate: 60 } })
    if (!res.ok) return []
    const all = (await res.json()) as Hospital[]
    if (region === 'uae') return all
    // Indian listings also cover other states; keep Kerala ones only.
    return all.filter((h) => same(h.state, 'Kerala') || KERALA_DISTRICTS.some((d) => same(h.district, d)))
  } catch { return [] }
}

export async function RegionPage({ region, searchParams }: { region: Region; searchParams: RegionParams }) {
  const cfg = REGIONS[region]
  const sp = await searchParams
  const all = await fetchRegion(region)
  const q = (sp.q ?? '').trim().toLowerCase()
  const listed = all.filter((h) =>
    (!sp.area || inArea(h, sp.area)) &&
    (!sp.type || h.type === sp.type) &&
    (!q || [h.name, h.district, h.address, ...(h.services ?? []), ...(h.treatments ?? [])].some((v) => (v ?? '').toLowerCase().includes(q))))
  const base = `/hospitals/${region}`
  const href = (patch: { area?: string; type?: string }) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) next.set(k, v)
    const qs = next.toString()
    return qs ? `${base}?${qs}` : base
  }
  const tile = (active: boolean) => `rounded-card border px-3 py-3 text-left transition-colors ${active ? 'bg-kerala-700 border-kerala-700 text-white' : 'bg-white border-gray-100 hover:border-kerala-300'}`
  const chip = (active: boolean) => `px-3 py-1.5 rounded-full border text-sm ${active ? 'bg-kerala-700 border-kerala-700 text-white' : 'bg-white border-gray-200 text-gray-700'}`

  return (
    <>
      <GradientHero variant="hospital" size="md">
        <div className="max-w-3xl">
          <h1 className="text-3xl md:text-5xl text-white">{cfg.title}</h1>
          <p className="text-white/70 mt-3">{cfg.intro}</p>
          <div className="mt-5 flex flex-wrap gap-6 text-white">
            <p><strong className="text-2xl">{all.length}</strong> <span className="text-sm text-white/70">centres listed</span></p>
            <p><strong className="text-2xl">{all.filter((h) => h.panchakarma).length}</strong> <span className="text-sm text-white/70">offer Panchakarma</span></p>
            <p><strong className="text-2xl">{cfg.areas.filter((a) => all.some((h) => inArea(h, a))).length}</strong> <span className="text-sm text-white/70">{cfg.areaLabel.toLowerCase()}s covered</span></p>
          </div>
        </div>
      </GradientHero>

      <Breadcrumbs items={[{ label: 'Hospitals', href: '/hospitals' }, { label: region === 'uae' ? 'UAE' : 'Kerala' }]} />

      <div className="container mx-auto px-4 py-8">
        <h2 className="font-serif text-2xl text-kerala-700 mb-3">Browse by {cfg.areaLabel.toLowerCase()}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
          {cfg.areas.map((a) => {
            const active = sp.area === a
            const n = all.filter((h) => inArea(h, a)).length
            return (
              <Link key={a} href={href({ area: active ? undefined : a })} className={tile(active)} aria-current={active ? 'true' : undefined}>
                <span className="block text-sm font-semibold">{a}</span>
                <span className={`block text-xs ${active ? 'text-white/80' : 'text-gray-500'}`}>{n} centre{n === 1 ? '' : 's'}</span>
              </Link>
            )
          })}
        </div>

        <form action={base} className="flex flex-wrap gap-2 mb-4">
          {sp.area && <input type="hidden" name="area" value={sp.area} />}
          {sp.type && <input type="hidden" name="type" value={sp.type} />}
          <input name="q" defaultValue={sp.q ?? ''} aria-label="Search" placeholder="Search name, area or treatment" className="flex-1 min-w-0 px-3 py-2 text-sm border border-gray-200 rounded-md bg-white" />
          <button type="submit" className="px-4 py-2 text-sm font-semibold bg-kerala-600 text-white rounded-md">Search</button>
        </form>
        <div className="flex flex-wrap gap-2 mb-6">
          {TYPES.map(([value, label]) => (
            <Link key={value} href={href({ type: sp.type === value ? undefined : value })} className={chip(sp.type === value)}>{label}</Link>
          ))}
          {(sp.area || sp.type || sp.q) && <Link href={base} className="px-3 py-1.5 text-sm text-kerala-700 underline">Clear</Link>}
        </div>

        <p className="text-sm text-muted mb-6"><strong className="text-ink">{listed.length}</strong> centre{listed.length === 1 ? '' : 's'}</p>
        {listed.length === 0 ? (
          <div className="text-center py-16 bg-white border border-gray-100 rounded-card">
            <p className="text-muted">Nothing listed here yet.</p>
            <Link href="/hospitals/register" className="text-kerala-700 underline text-sm">Add your centre</Link>
          </div>
        ) : (
          <HospitalListing hospitals={listed} />
        )}
      </div>
    </>
  )
}
