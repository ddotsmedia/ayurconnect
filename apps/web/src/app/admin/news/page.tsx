'use client'

// Admin news dashboard — Create / Pending / Published tabs. Auth is enforced
// at the /admin layout level (session + ADMIN role). Doctors also land here
// via /admin? Actually no — /admin is admin-only. We'll surface the /admin/news
// URL to doctors from their own dashboard in a follow-up; for now doctors can
// still hit the API to submit posts and this page lets ADMINs approve them.

import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../../lib/admin-api'
import { NewsEditor } from '../../../components/admin/news/NewsEditor'

type NewsPost = {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  imageUrl: string | null
  category: string
  status: 'draft' | 'pending_approval' | 'published' | 'rejected'
  isHighlighted: boolean
  rejectionReason: string | null
  viewCount: number
  createdAt: string
  updatedAt: string
  publishedAt: string | null
  author: { id: string; name: string | null; email: string }
}

type Tab = 'create' | 'pending' | 'published'
const CATEGORIES = ['announcement', 'industry', 'event', 'guide'] as const

const emptyForm = {
  id:       null as string | null,
  title:    '',
  excerpt:  '',
  content:  '',
  imageUrl: '',
  category: 'announcement' as (typeof CATEGORIES)[number],
  isHighlighted: false,
}

export default function AdminNewsPage() {
  const [tab, setTab] = useState<Tab>('create')
  const [items, setItems] = useState<NewsPost[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [form, setForm] = useState({ ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const loadPending = useCallback(async () => {
    setLoading(true); setErr(null)
    try {
      const data = await adminApi.get<{ items: NewsPost[] }>('/admin/news/pending')
      setItems(data.items)
    } catch (e) { setErr(String(e)) } finally { setLoading(false) }
  }, [])

  const loadPublished = useCallback(async () => {
    setLoading(true); setErr(null)
    try {
      const data = await adminApi.get<{ items: NewsPost[] }>('/admin/news?status=published')
      setItems(data.items)
    } catch (e) { setErr(String(e)) } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    if (tab === 'pending')   loadPending()
    if (tab === 'published') loadPublished()
    if (tab === 'create')    { setItems([]); setErr(null) }
  }, [tab, loadPending, loadPublished])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setErr(null)
    try {
      const payload = {
        title: form.title, excerpt: form.excerpt, content: form.content,
        category: form.category, imageUrl: form.imageUrl || null,
      }
      if (form.id) {
        await adminApi.patch(`/admin/news/${form.id}`, { ...payload, isHighlighted: form.isHighlighted })
        alert('Updated.')
      } else {
        await adminApi.post('/admin/news', payload)
        alert('Created. Admins publish immediately; doctors go to Pending.')
      }
      setForm({ ...emptyForm })
    } catch (e) { setErr(String(e)) } finally { setSaving(false) }
  }

  function startEdit(p: NewsPost) {
    setForm({
      id: p.id, title: p.title, excerpt: p.excerpt, content: p.content,
      imageUrl: p.imageUrl ?? '', category: (CATEGORIES as readonly string[]).includes(p.category)
        ? (p.category as (typeof CATEGORIES)[number]) : 'announcement',
      isHighlighted: p.isHighlighted,
    })
    setTab('create')
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function approve(id: string) {
    try { await adminApi.patch(`/admin/news/${id}/approve`, {}); await loadPending() }
    catch (e) { alert(String(e)) }
  }

  async function reject(id: string) {
    const reason = rejectReason.trim()
    if (!reason) { alert('Reason required.'); return }
    try {
      await adminApi.patch(`/admin/news/${id}/reject`, { reason })
      setRejectingId(null); setRejectReason('')
      await loadPending()
    } catch (e) { alert(String(e)) }
  }

  async function remove(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return
    try { await adminApi.del(`/admin/news/${id}`); await loadPublished() }
    catch (e) { alert(String(e)) }
  }

  async function toggleHighlight(p: NewsPost) {
    try {
      await adminApi.patch(`/admin/news/${p.id}`, { isHighlighted: !p.isHighlighted })
      await loadPublished()
    } catch (e) { alert(String(e)) }
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl font-bold">News</h1>
        <p className="text-gray-600 mt-1 text-sm">Admins publish immediately; doctor submissions go to the Pending tab.</p>
      </header>

      <nav className="flex gap-1 border-b border-gray-200 text-sm overflow-x-auto">
        {(['create', 'pending', 'published'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 -mb-px border-b-2 font-medium capitalize whitespace-nowrap ${tab === t ? 'border-kerala-700 text-kerala-800' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
          >
            {t === 'create' && (form.id ? 'Edit' : 'Create')}
            {t === 'pending' && 'Pending Approval'}
            {t === 'published' && 'Published'}
          </button>
        ))}
      </nav>

      {err && <div className="p-3 rounded bg-red-50 text-red-800 text-sm">{err}</div>}

      {/* ─── CREATE / EDIT ───────────────────────────────────── */}
      {tab === 'create' && (
        <form onSubmit={submit} className="space-y-3 bg-white border border-gray-100 rounded-card p-4 md:p-6">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Title *</label>
            <input required maxLength={255} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Category *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as (typeof CATEGORIES)[number] })}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Image URL</label>
              <input type="url" maxLength={500} placeholder="/uploads/... or https://..." value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm" />
              <p className="text-[11px] text-gray-500 mt-1">Upload via <code>POST /api/uploads</code> (existing endpoint), paste the returned URL here.</p>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Excerpt *</label>
            <textarea required maxLength={500} rows={2} value={form.excerpt}
              onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-none" />
            <div className="text-[11px] text-gray-400 text-right mt-0.5">{form.excerpt.length}/500</div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Content *</label>
            <NewsEditor value={form.content} onChange={(html) => setForm({ ...form, content: html })} placeholder="Write the article body…" />
          </div>
          {form.id && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isHighlighted}
                onChange={(e) => setForm({ ...form, isHighlighted: e.target.checked })}
                className="accent-kerala-600" />
              Featured (highlight on homepage ticker + featured lists)
            </label>
          )}
          <div className="flex gap-2">
            <button disabled={saving} type="submit"
              className="px-4 py-2 bg-kerala-700 hover:bg-kerala-800 disabled:opacity-50 text-white text-sm font-semibold rounded">
              {saving ? 'Saving…' : form.id ? 'Save changes' : 'Publish / Submit'}
            </button>
            {form.id && (
              <button type="button" onClick={() => setForm({ ...emptyForm })}
                className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded font-semibold">
                Cancel edit
              </button>
            )}
          </div>
        </form>
      )}

      {/* ─── PENDING QUEUE ───────────────────────────────────── */}
      {tab === 'pending' && (
        <div className="space-y-3">
          {loading && <div className="text-sm text-gray-500">Loading…</div>}
          {!loading && items.length === 0 && (
            <div className="bg-white border border-gray-100 rounded-card p-6 text-sm text-gray-500 text-center">No posts waiting for approval.</div>
          )}
          {items.map((p) => (
            <article key={p.id} className="bg-white border border-gray-100 rounded-card p-4 md:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-ink text-base">{p.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">by {p.author?.name ?? p.author?.email} · {p.category} · {new Date(p.createdAt).toLocaleString()}</p>
                  <p className="text-sm text-gray-700 mt-2">{p.excerpt}</p>
                </div>
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  <button onClick={() => approve(p.id)} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded">Approve</button>
                  <button onClick={() => { setRejectingId(p.id); setRejectReason('') }} className="px-3 py-1.5 border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold rounded">Reject</button>
                  <button onClick={() => startEdit(p)} className="px-3 py-1.5 border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold rounded">Edit</button>
                </div>
              </div>
              {rejectingId === p.id && (
                <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                  <textarea rows={2} maxLength={1000} placeholder="Reason for rejection (required)"
                    value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
                    className="w-full border border-rose-200 rounded-md px-3 py-2 text-sm" />
                  <div className="flex gap-2">
                    <button onClick={() => reject(p.id)} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded">Confirm reject</button>
                    <button onClick={() => setRejectingId(null)} className="px-3 py-1.5 text-gray-700 hover:bg-gray-100 text-xs rounded font-semibold">Cancel</button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* ─── PUBLISHED LIST ──────────────────────────────────── */}
      {tab === 'published' && (
        <div className="bg-white border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Views</th>
                <th className="px-4 py-2.5">Published</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Loading…</td></tr>}
              {!loading && items.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No published posts yet.</td></tr>
              )}
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5">
                    <a href={`/news/${p.slug}`} target="_blank" rel="noreferrer" className="font-medium text-kerala-800 hover:underline">
                      {p.title}
                    </a>
                    {p.isHighlighted && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-gold-100 text-gold-800 uppercase tracking-wider">Featured</span>}
                  </td>
                  <td className="px-4 py-2.5 text-xs"><span className="px-2 py-0.5 rounded-full bg-gray-100">{p.category}</span></td>
                  <td className="px-4 py-2.5 text-xs">{p.viewCount}</td>
                  <td className="px-4 py-2.5 text-xs">{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString() : '—'}</td>
                  <td className="px-4 py-2.5 text-right space-x-3 whitespace-nowrap">
                    <button onClick={() => toggleHighlight(p)} className="text-gold-700 hover:underline text-xs">{p.isHighlighted ? 'Unfeature' : 'Feature'}</button>
                    <button onClick={() => startEdit(p)} className="text-kerala-700 hover:underline text-xs">Edit</button>
                    <button onClick={() => remove(p.id, p.title)} className="text-red-600 hover:underline text-xs">Delete</button>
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
