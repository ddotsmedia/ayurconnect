'use client'

import { useState } from 'react'
import { adminApi, AdminApiError } from '../../../lib/admin-api'

type Conf = 'high' | 'medium' | 'low'
type Preview = { url: string; title: string | null; description: string | null; image: string | null }
type PreviewResponse = {
  draft: Record<string, unknown>
  previews: Preview[]
  errors: Array<{ url: string; reason: string }>
  aiNote: string | null
  imageNote: string
}

const EMIRATES = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
const TYPES = ['clinic', 'hospital', 'panchakarma', 'wellness', 'pharmacy']

type Form = {
  name: string; type: string; country: string; state: string; district: string
  address: string; contact: string; whatsapp: string; email: string
  services: string; languages: string; profile: string; panchakarma: boolean; establishedYear: string
  websiteUrl: string; instagramUrl: string; facebookUrl: string; youtubeUrl: string
  sourceUrl: string
}

const s = (v: unknown) => (typeof v === 'string' ? v : '')
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').join(', ') : '')

function toForm(d: Record<string, unknown>): Form {
  return {
    name: s(d.name), type: TYPES.includes(s(d.type)) ? s(d.type) : 'clinic',
    country: s(d.country) || 'AE', state: s(d.state), district: s(d.district),
    address: s(d.address), contact: s(d.contact), whatsapp: s(d.whatsapp), email: s(d.email),
    services: list(d.services), languages: list(d.languages), profile: s(d.profile),
    panchakarma: d.panchakarma === true, establishedYear: d.establishedYear ? String(d.establishedYear) : '',
    websiteUrl: s(d.websiteUrl), instagramUrl: s(d.instagramUrl), facebookUrl: s(d.facebookUrl), youtubeUrl: s(d.youtubeUrl),
    sourceUrl: s(d.sourceUrl),
  }
}

const csv = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean)
const input = 'w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-kerala-600 focus:outline-none focus:ring-1 focus:ring-kerala-600'

export default function ClinicFromUrlPage() {
  const [links, setLinks] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [res, setRes] = useState<PreviewResponse | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [photoOk, setPhotoOk] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [dupMsg, setDupMsg] = useState<string | null>(null)

  const conf = (res?.draft.confidence ?? {}) as Record<string, Conf | undefined>
  const badge = (k: string) => {
    const c = conf[k]
    if (!c) return null
    const tone = c === 'high' ? 'bg-green-100 text-green-800' : c === 'medium' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
    return <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-medium ${tone}`}>{c} confidence</span>
  }

  async function fetchDetails(e: React.FormEvent) {
    e.preventDefault()
    const urls = links.split(/\s+/).map((x) => x.trim()).filter(Boolean)
    if (urls.length === 0) return
    setBusy(true); setError(null); setSaved(null); setDupMsg(null); setRes(null); setForm(null); setPhotoOk(false)
    try {
      const r = await adminApi.post<PreviewResponse>('/admin/clinic-from-url/preview', { urls })
      setRes(r); setForm(toForm(r.draft))
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : String(err))
    } finally { setBusy(false) }
  }

  async function save(allowDuplicate: boolean) {
    if (!form) return
    setSaving(true); setError(null); setDupMsg(null)
    try {
      const body = { ...form, services: csv(form.services), languages: csv(form.languages), allowDuplicate }
      const r = await adminApi.post<{ id: string; name: string }>('/admin/clinic-save', body)
      setSaved(`${r.name} was added as pending. Approve it from the Hospitals list when ready.`)
      setForm(null); setRes(null); setLinks('')
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 409) setDupMsg(err.message.replace(/^Admin API 409 — /, ''))
      else setError(err instanceof AdminApiError ? err.message : String(err))
    } finally { setSaving(false) }
  }

  const set = (k: keyof Form, v: string | boolean) => setForm((f) => (f ? { ...f, [k]: v } : f))
  const img = res?.previews.find((p) => p.image)?.image ?? null
  const chips = form ? csv(form.services) : []

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Add clinic from links</h1>
        <p className="mt-1 text-gray-600">Paste a clinic&apos;s website, Instagram, Facebook or Google Maps link. We read the public page, draft the details, and you review before saving. Nothing is published until you approve it.</p>
      </header>

      {saved && <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{saved}</div>}
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>}

      <form onSubmit={fetchDetails} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <label className="block text-sm font-medium">Links (one per line, up to 5)</label>
        <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={3} placeholder={'https://clinic-website.ae\nhttps://instagram.com/clinic'} className={`${input} mt-2 font-mono`} />
        <div className="mt-3 flex items-center gap-3">
          <button disabled={busy || !links.trim()} className="rounded-md bg-kerala-700 px-4 py-2 text-sm font-medium text-white hover:bg-kerala-800 disabled:opacity-50">
            {busy ? 'Reading links…' : 'Fetch details'}
          </button>
          <span className="text-xs text-gray-500">Instagram and Facebook share little public data; use them mainly as extra links.</span>
        </div>
      </form>

      {res && res.errors.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Could not read: {res.errors.map((x) => `${x.url} (${x.reason})`).join('; ')}
        </div>
      )}
      {res?.aiNote && <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">AI step: {res.aiNote}</div>}

      {form && res && (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          {/* Live preview of the public card */}
          <aside className="lg:sticky lg:top-4 lg:self-start">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Preview</p>
            <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-md">
              <div className="relative h-40 bg-gradient-to-br from-kerala-700 to-emerald-900">
                {photoOk && img && /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-full w-full object-cover" />}
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-kerala-800">{form.state || 'UAE'}</span>
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <h2 className="text-lg font-semibold leading-tight">{form.name || 'Clinic name'}</h2>
                  <p className="text-sm text-gray-500">{[form.district, form.state].filter(Boolean).join(', ') || 'Area, emirate'}</p>
                </div>
                {form.profile && <p className="line-clamp-4 text-sm text-gray-700">{form.profile}</p>}
                {chips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {chips.slice(0, 8).map((c) => <span key={c} className="rounded-full bg-kerala-50 px-2 py-0.5 text-xs text-kerala-800">{c}</span>)}
                  </div>
                )}
                <div className="flex gap-2 pt-1 text-sm">
                  <span className="flex-1 rounded-md bg-green-600 py-2 text-center font-medium text-white">WhatsApp</span>
                  <span className="flex-1 rounded-md border border-gray-300 py-2 text-center font-medium">Call</span>
                </div>
                <p className="truncate text-xs text-gray-500">{form.contact || 'No phone found'}{form.email ? ` · ${form.email}` : ''}</p>
              </div>
            </article>
            {img && (
              <label className="mt-3 flex items-start gap-2 text-xs text-gray-600">
                <input type="checkbox" checked={photoOk} onChange={(e) => setPhotoOk(e.target.checked)} className="mt-0.5" />
                <span>Show the page&apos;s preview image here. {res.imageNote}</span>
              </label>
            )}
            <ul className="mt-3 space-y-1 text-xs text-gray-500">
              {res.previews.map((p) => <li key={p.url} className="truncate">Source: {p.url}</li>)}
            </ul>
          </aside>

          {/* Editable details */}
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2 text-sm font-medium">Name{badge('name')}<input className={`${input} mt-1`} value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
              <label className="text-sm font-medium">Type{badge('type')}
                <select className={`${input} mt-1`} value={form.type} onChange={(e) => set('type', e.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label className="text-sm font-medium">Emirate{badge('state')}
                <select className={`${input} mt-1`} value={form.state} onChange={(e) => set('state', e.target.value)}>
                  <option value="">Select…</option>{EMIRATES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium">Area / city *{badge('district')}<input className={`${input} mt-1`} value={form.district} onChange={(e) => set('district', e.target.value)} /></label>
              <label className="text-sm font-medium">Established{badge('establishedYear')}<input className={`${input} mt-1`} value={form.establishedYear} onChange={(e) => set('establishedYear', e.target.value)} /></label>
              <label className="sm:col-span-2 text-sm font-medium">Address{badge('address')}<input className={`${input} mt-1`} value={form.address} onChange={(e) => set('address', e.target.value)} /></label>
              <label className="text-sm font-medium">Phone{badge('contact')}<input className={`${input} mt-1`} value={form.contact} onChange={(e) => set('contact', e.target.value)} /></label>
              <label className="text-sm font-medium">WhatsApp{badge('whatsapp')}<input className={`${input} mt-1`} value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></label>
              <label className="sm:col-span-2 text-sm font-medium">Email{badge('email')}<input className={`${input} mt-1`} value={form.email} onChange={(e) => set('email', e.target.value)} /></label>
              <label className="sm:col-span-2 text-sm font-medium">Services (comma separated){badge('services')}<input className={`${input} mt-1`} value={form.services} onChange={(e) => set('services', e.target.value)} /></label>
              <label className="sm:col-span-2 text-sm font-medium">Languages (comma separated){badge('languages')}<input className={`${input} mt-1`} value={form.languages} onChange={(e) => set('languages', e.target.value)} /></label>
              <label className="sm:col-span-2 text-sm font-medium">Profile{badge('profile')}<textarea rows={4} className={`${input} mt-1`} value={form.profile} onChange={(e) => set('profile', e.target.value)} /></label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.panchakarma} onChange={(e) => set('panchakarma', e.target.checked)} /> Offers Panchakarma</label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(['websiteUrl', 'instagramUrl', 'facebookUrl', 'youtubeUrl'] as const).map((k) => (
                <label key={k} className="text-sm font-medium">{k.replace('Url', '')}<input className={`${input} mt-1`} value={form[k]} onChange={(e) => set(k, e.target.value)} /></label>
              ))}
            </div>

            {dupMsg && (
              <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                {dupMsg}
                <button type="button" onClick={() => save(true)} className="ml-3 rounded border border-amber-700 px-2 py-1 text-xs font-medium">Add anyway</button>
              </div>
            )}
            <div className="flex items-center gap-3 border-t pt-4">
              <button type="button" disabled={saving || !form.name.trim() || !form.district.trim()} onClick={() => save(false)} className="rounded-md bg-kerala-700 px-5 py-2 text-sm font-medium text-white hover:bg-kerala-800 disabled:opacity-50">
                {saving ? 'Saving…' : 'Save as pending'}
              </button>
              <span className="text-xs text-gray-500">Saved as pending; it is not public until you approve it.</span>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
