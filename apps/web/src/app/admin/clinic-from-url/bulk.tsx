'use client'

import Link from 'next/link'
import { useState } from 'react'
import { adminApi, AdminApiError } from '../../../../lib/admin-api'
import { KERALA_DISTRICTS } from '../../../../lib/data/jobs'

const MAX_CLINICS = 30
const EMIRATES = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
const TYPES = ['clinic', 'hospital', 'panchakarma', 'wellness', 'pharmacy']

type Row = {
  key: number
  links: string[]
  status: 'waiting' | 'reading' | 'ready' | 'failed' | 'saving' | 'saved' | 'duplicate'
  note: string
  include: boolean
  draft: Record<string, unknown>
}

const s = (v: unknown) => (typeof v === 'string' ? v : '')
const input = 'w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm'

export default function BulkClinicPage() {
  const [text, setText] = useState('')
  const [country, setCountry] = useState<'AE' | 'IN'>('AE')
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState(false)

  const patch = (key: number, p: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...p } : r)))
  const edit = (key: number, field: string, value: string) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, draft: { ...r.draft, [field]: value } } : r)))

  const lines = text.split('\n').map((l) => l.split(/[\s,]+/).filter(Boolean)).filter((l) => l.length > 0)

  async function readAll() {
    const list: Row[] = lines.slice(0, MAX_CLINICS).map((links, i) => ({ key: i, links, status: 'waiting', note: '', include: true, draft: {} }))
    setRows(list)
    setBusy(true)
    // One at a time, so the server is never reading many sites at once.
    for (const row of list) {
      patch(row.key, { status: 'reading' })
      const fallback = { country, state: country === 'IN' ? 'Kerala' : '', websiteUrl: row.links[0], sourceUrl: row.links[0] }
      try {
        const r = await adminApi.post<{ draft: Record<string, unknown>; aiNote: string | null }>('/admin/clinic-from-url/preview', { urls: row.links.slice(0, 5) })
        const draft = { ...fallback, ...r.draft, country: s(r.draft.country) || country }
        if (!s(r.draft.state)) draft.state = fallback.state
        patch(row.key, { status: 'ready', draft, note: r.aiNote ? `AI step: ${r.aiNote}` : '' })
      } catch (err) {
        patch(row.key, { status: 'failed', draft: fallback, note: err instanceof AdminApiError ? err.message : String(err) })
      }
    }
    setBusy(false)
  }

  const complete = (r: Row) => Boolean(s(r.draft.name).trim() && s(r.draft.district).trim())

  async function save(row: Row, allowDuplicate = false) {
    patch(row.key, { status: 'saving' })
    try {
      await adminApi.post('/admin/clinic-save', { ...row.draft, allowDuplicate })
      patch(row.key, { status: 'saved', note: 'Saved as pending' })
    } catch (err) {
      const duplicate = err instanceof AdminApiError && err.status === 409
      patch(row.key, { status: duplicate ? 'duplicate' : 'failed', note: err instanceof AdminApiError ? err.message : String(err) })
    }
  }

  const saveable = rows.filter((r) => r.include && complete(r) && (r.status === 'ready' || r.status === 'failed'))

  async function saveAll() {
    setBusy(true)
    for (const row of saveable) await save(row)
    setBusy(false)
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Add many clinics</h1>
        <p className="mt-1 text-gray-600">One clinic per line. Put a clinic&apos;s website, social and map links on the same line. Review the drafts, then save them as pending. Approve them in <Link href="/admin/verify" className="underline">Verify</Link>.</p>
      </header>

      <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-3">
        <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} disabled={busy} aria-label="Clinic links"
          placeholder={'https://first-clinic.ae https://instagram.com/firstclinic\nhttps://second-clinic.com'} className={`${input} font-mono`} />
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm">Country{' '}
            <select value={country} onChange={(e) => setCountry(e.target.value as 'AE' | 'IN')} disabled={busy} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm">
              <option value="AE">UAE</option><option value="IN">India (Kerala)</option>
            </select>
          </label>
          <button type="button" onClick={readAll} disabled={busy || lines.length === 0} className="rounded-md bg-kerala-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy ? 'Working…' : `Read ${Math.min(lines.length, MAX_CLINICS)} clinic(s)`}
          </button>
          {lines.length > MAX_CLINICS && <span className="text-xs text-amber-700">Only the first {MAX_CLINICS} are read at a time.</span>}
        </div>
      </div>

      {rows.map((r) => (
        <div key={r.key} className="rounded-xl border border-gray-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <input type="checkbox" aria-label="Include" checked={r.include} disabled={r.status === 'saved'} onChange={(e) => patch(r.key, { include: e.target.checked })} />
            <span className="min-w-0 flex-1 truncate text-gray-500">{r.links.join('  ')}</span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">{r.status}</span>
          </div>
          {r.note && <p className="text-xs text-amber-800">{r.note}</p>}
          {r.status === 'duplicate' && <button type="button" onClick={() => save(r, true)} className="rounded border border-amber-700 px-2 py-1 text-xs">Add anyway</button>}
          {r.status !== 'waiting' && r.status !== 'reading' && r.status !== 'saved' && (
            <div className="grid gap-2 sm:grid-cols-3">
              <input className={input} aria-label="Name" placeholder="Name *" value={s(r.draft.name)} onChange={(e) => edit(r.key, 'name', e.target.value)} />
              <select className={input} aria-label="Type" value={s(r.draft.type) || 'clinic'} onChange={(e) => edit(r.key, 'type', e.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              {s(r.draft.country) === 'AE' ? (
                <select className={input} aria-label="Emirate" value={s(r.draft.state)} onChange={(e) => edit(r.key, 'state', e.target.value)}>
                  <option value="">Emirate…</option>{EMIRATES.map((x) => <option key={x}>{x}</option>)}
                </select>
              ) : (
                <input className={input} aria-label="State" placeholder="State" value={s(r.draft.state)} onChange={(e) => edit(r.key, 'state', e.target.value)} />
              )}
              <input className={input} aria-label="Area or district" placeholder={s(r.draft.country) === 'IN' ? 'District *' : 'Area / city *'} list={s(r.draft.country) === 'IN' ? 'kerala-districts' : undefined} value={s(r.draft.district)} onChange={(e) => edit(r.key, 'district', e.target.value)} />
              <input className={input} aria-label="Phone" placeholder="Phone" value={s(r.draft.contact)} onChange={(e) => edit(r.key, 'contact', e.target.value)} />
              <input className={input} aria-label="WhatsApp" placeholder="WhatsApp" value={s(r.draft.whatsapp)} onChange={(e) => edit(r.key, 'whatsapp', e.target.value)} />
              <input className={`${input} sm:col-span-3`} aria-label="Address" placeholder="Address" value={s(r.draft.address)} onChange={(e) => edit(r.key, 'address', e.target.value)} />
              <textarea rows={2} className={`${input} sm:col-span-3`} aria-label="Profile" placeholder="Profile" value={s(r.draft.profile)} onChange={(e) => edit(r.key, 'profile', e.target.value)} />
            </div>
          )}
        </div>
      ))}
      <datalist id="kerala-districts">{KERALA_DISTRICTS.map((d) => <option key={d} value={d} />)}</datalist>

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={saveAll} disabled={busy || saveable.length === 0} className="rounded-md bg-kerala-700 px-5 py-2 text-sm font-medium text-white disabled:opacity-50">
            Save {saveable.length} as pending
          </button>
          <span className="text-xs text-gray-500">Rows need a name and area before they can be saved.</span>
        </div>
      )}
    </div>
  )
}
