'use client'

import { useState } from 'react'
import { ImagePlus, Loader2, Check, X } from 'lucide-react'
import { adminApi } from '../../../lib/admin-api'
import { compressImage } from '../../../lib/image-compress'
import { inputClass } from '../../../components/admin/entity-form-shell'

const MAX_POSTERS = 20
const TITLE_MAX = 200

// Shrinks the file in the browser (so large designs fit the upload limit),
// then stores it without cropping.
async function uploadPoster(file: File): Promise<string> {
  const ready = await compressImage(file, { maxSide: 2000, quality: 0.92 })
  const fd = new FormData()
  fd.append('file', ready)
  const r = await fetch('/api/articles/upload-image?mode=poster', { method: 'POST', credentials: 'include', body: fd })
  if (!r.ok) {
    const j = await r.json().catch(() => null) as { error?: string } | null
    throw new Error(j?.error ?? `Upload failed (${r.status})`)
  }
  return ((await r.json()) as { url: string }).url
}

const titleFrom = (name: string) =>
  name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, TITLE_MAX)

/** Single poster / cover picture inside the article form. */
export function PosterField({ url, onChange }: { url: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function pick(file?: File) {
    if (!file) return
    setBusy(true); setErr(null)
    try { onChange(await uploadPoster(file)) }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
    finally { setBusy(false) }
  }

  return (
    <div>
      <p className="text-sm font-medium mb-1">Poster / cover picture</p>
      <div className="flex flex-wrap items-center gap-3">
        {url && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={url} alt="" className="h-32 w-auto max-w-[160px] object-contain rounded border bg-gray-50" />
        )}
        <label className="cursor-pointer inline-flex items-center gap-2 border-2 border-dashed border-gray-300 rounded-md px-4 py-3 text-sm hover:border-kerala-400">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
          {busy ? 'Uploading…' : url ? 'Change picture' : 'Choose picture'}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {url && <button type="button" onClick={() => onChange('')} className="text-xs text-red-600 hover:underline">Remove</button>}
      </div>
      {err && <p className="text-xs text-red-600 mt-1">{err}</p>}
    </div>
  )
}

type Item = {
  key: string
  file: File
  preview: string
  title: string
  caption: string
  state: 'ready' | 'busy' | 'done' | 'failed'
  url?: string
  error?: string
}

/** Pick several posters, adjust the titles, publish them all. */
export function BulkPosterUpload({
  categories, onPublished, onClose,
}: {
  categories: string[]
  onPublished: () => void
  onClose: () => void
}) {
  const [items, setItems] = useState<Item[]>([])
  const [category, setCategory] = useState('lifestyle')
  const [language, setLanguage] = useState('en')
  const [working, setWorking] = useState(false)
  const [mode, setMode] = useState<'now' | 'draft' | 'daily'>('now')
  const [start, setStart] = useState('')
  const [series, setSeries] = useState('')

  const update = (key: string, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)))

  function add(files: FileList | null) {
    if (!files) return
    const next = Array.from(files).map((file): Item => ({
      key: `${file.name}-${file.size}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
      title: titleFrom(file.name),
      caption: '',
      state: 'ready',
    }))
    setItems((list) => [...list, ...next].slice(0, MAX_POSTERS))
  }

  const pending = items.filter((i) => i.state !== 'done')

  async function publish() {
    if (pending.some((i) => !i.title.trim())) { alert('Every poster needs a title.'); return }
    if (mode === 'daily' && !start) { alert('Choose the date and time of the first poster.'); return }
    setWorking(true)
    // One at a time, so a slow server is not hit with many uploads together.
    for (const item of pending) {
      // "One per day": each poster's day follows its place in the list.
      const when = mode === 'daily' ? new Date(start) : null
      when?.setDate(when.getDate() + items.indexOf(item))
      update(item.key, { state: 'busy', error: undefined })
      let url = item.url
      try {
        url ??= await uploadPoster(item.file)
        const title = item.title.trim()
        await adminApi.post('/articles', {
          title,
          content: item.caption.trim() || title,
          category,
          language,
          featuredImage: url,
          featuredImageAlt: title.slice(0, 200),
          status: mode === 'draft' ? 'draft' : 'published',
          // Parts are numbered by their place in the list.
          ...(series.trim() ? { series: series.trim(), seriesPart: items.indexOf(item) + 1 } : {}),
          ...(when ? { publishedAt: when.toISOString() } : {}),
        })
        update(item.key, { state: 'done', url })
      } catch (e) {
        update(item.key, { state: 'failed', url, error: e instanceof Error ? e.message : String(e) })
      }
    }
    setWorking(false)
    onPublished()
  }

  return (
    <div className="bg-white border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Upload many posters (up to {MAX_POSTERS})</h2>
        <button type="button" onClick={onClose} disabled={working} className="text-sm text-gray-600 hover:underline">Close</button>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          Category{' '}
          <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => <option key={c} value={c}>{c.replace(/-/g, ' ')}</option>)}
          </select>
        </label>
        <label className="text-sm">
          Language{' '}
          <select className={inputClass} value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="en">English</option>
            <option value="ml">Malayalam</option>
          </select>
        </label>
        <label className="text-sm">
          When{' '}
          <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="now">Publish now</option>
            <option value="daily">One per day</option>
            <option value="draft">Save as drafts</option>
          </select>
        </label>
        <label className="text-sm">
          Series (optional){' '}
          <input className={inputClass} maxLength={120} value={series} onChange={(e) => setSeries(e.target.value)} />
        </label>
        {mode === 'daily' && (
          <label className="text-sm">
            First poster on{' '}
            <input type="datetime-local" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
        )}
      </div>

      <label className="block cursor-pointer border-2 border-dashed border-gray-300 rounded-md p-6 text-center text-sm text-gray-600 hover:border-kerala-400">
        <ImagePlus className="w-6 h-6 mx-auto text-gray-400 mb-1" />
        Choose posters (JPG, PNG or WebP). You can select several together.
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={working} onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      </label>

      <ul className="space-y-3">
        {items.map((i) => (
          <li key={i.key} className="flex gap-3 border rounded-md p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.preview} alt="" className="w-20 h-20 object-contain rounded bg-gray-50 shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <input aria-label="Title" className={inputClass} value={i.title} maxLength={TITLE_MAX} disabled={working || i.state === 'done'} onChange={(e) => update(i.key, { title: e.target.value })} placeholder="Title" />
              <input aria-label="Caption" className={inputClass} value={i.caption} disabled={working || i.state === 'done'} onChange={(e) => update(i.key, { caption: e.target.value })} placeholder="Short caption (optional)" />
              {i.error && <p className="text-xs text-red-600">{i.error}</p>}
            </div>
            <div className="w-16 shrink-0 text-xs text-right">
              {i.state === 'busy' && <Loader2 className="w-4 h-4 animate-spin inline" />}
              {i.state === 'done' && <span className="text-emerald-700 inline-flex items-center gap-1"><Check className="w-4 h-4" /> {mode === 'now' ? 'Live' : 'Saved'}</span>}
              {(i.state === 'ready' || i.state === 'failed') && !working && (
                <button type="button" aria-label="Remove poster" onClick={() => setItems((l) => l.filter((x) => x.key !== i.key))}><X className="w-4 h-4 text-gray-500" /></button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {pending.length > 0 && (
        <button type="button" onClick={publish} disabled={working} className="px-4 py-2 bg-kerala-700 text-white rounded text-sm hover:bg-kerala-800 disabled:opacity-50">
          {working ? 'Publishing…' : `Publish ${pending.length} poster${pending.length === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  )
}
