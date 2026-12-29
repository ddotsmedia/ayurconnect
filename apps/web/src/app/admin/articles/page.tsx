'use client'

import { useEffect, useRef, useState } from 'react'
import { adminApi } from '../../../lib/admin-api'
import { EntityFormShell, Field, inputClass } from '../../../components/admin/entity-form-shell'
import { ArticleImageUpload, AiOptimizeButton, SocialPreview } from './_editor-widgets'
import { PosterField, BulkPosterUpload } from './_poster-upload'
import { QuestionsAdmin } from './_questions-admin'
import { ArticleReport, StatusBadge, toLocalInput } from './_article-report'

const CATEGORIES = ['classical-text', 'research', 'seasonal-health', 'lifestyle', 'recipes']
const LANGUAGES = [{ id: 'en', name: 'English' }, { id: 'ml', name: 'Malayalam' }]

type Article = {
  id: string
  title: string
  content: string
  category: string
  source: string | null
  language: string
  featuredImage?: string | null
  featuredImageAlt?: string | null
  seoTitle?: string | null
  seoDescription?: string | null
  seoKeywords?: string | null
  readTimeMinutes?: number | null
  isFeatured?: boolean
  status?: string
  publishedAt?: string | null
  reviewedBy?: string | null
  series?: string | null
  seriesPart?: number | null
  viewCount?: number
  likeCount?: number
  shareCount?: number
  createdAt: string
}

const empty = {
  title: '', content: '', category: '', source: '', language: 'en',
  featuredImage: '', featuredImageAlt: '',
  seoTitle: '', seoDescription: '', seoKeywords: '',
  readTimeMinutes: 0, isFeatured: false,
  status: 'published', publishedAt: '', reviewedBy: '', series: '', seriesPart: 0,
}

type Tab = 'content' | 'seo' | 'social'

export default function ArticlesAdminPage() {
  const [items, setItems] = useState<Article[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ ...empty })
  const [showForm, setShowForm] = useState(false)
  const [showBulk, setShowBulk] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true); setError(null)
    try {
      const data = await adminApi.get<{ articles: Article[] }>('/articles/manage')
      setItems(data.articles)
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const contentRef = useRef<HTMLTextAreaElement>(null)
  const [tab, setTab] = useState<Tab>('content')

  function startEdit(a: Article) {
    setEditingId(a.id)
    setForm({
      title: a.title, content: a.content,
      category: a.category, source: a.source ?? '', language: a.language || 'en',
      featuredImage:    a.featuredImage    ?? '',
      featuredImageAlt: a.featuredImageAlt ?? '',
      seoTitle:         a.seoTitle         ?? '',
      seoDescription:   a.seoDescription   ?? '',
      seoKeywords:      a.seoKeywords      ?? '',
      readTimeMinutes:  a.readTimeMinutes  ?? 0,
      isFeatured:       a.isFeatured       ?? false,
      status:           a.status           ?? 'published',
      publishedAt:      toLocalInput(a.publishedAt),
      reviewedBy:       a.reviewedBy       ?? '',
      series:           a.series           ?? '',
      seriesPart:       a.seriesPart       ?? 0,
    })
    setTab('content')
    setShowForm(true)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function insertAtCursor(snippet: string) {
    const el = contentRef.current
    if (!el) { setForm((f) => ({ ...f, content: f.content + snippet })); return }
    const start = el.selectionStart, end = el.selectionEnd
    const next  = form.content.slice(0, start) + snippet + form.content.slice(end)
    setForm((f) => ({ ...f, content: next }))
    // Restore caret after React re-render.
    setTimeout(() => { el.focus(); el.setSelectionRange(start + snippet.length, start + snippet.length) }, 0)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    // A poster can stand on its own: its title doubles as the text.
    const content = form.content.trim() || (form.featuredImage ? form.title.trim() : '')
    if (!content) { alert('Add a poster or write the article text.'); return }
    setSaving(true)
    const original = items.find((a) => a.id === editingId)
    const body = {
      ...form, content,
      featuredImageAlt: form.featuredImageAlt || (form.featuredImage ? form.title : ''),
      // The browser knows the admin's time zone; send an exact moment.
      publishedAt: form.publishedAt ? new Date(form.publishedAt).toISOString() : null,
      // Keep the original review date unless the reviewer changes.
      reviewedBy: original && (original.reviewedBy ?? '') === form.reviewedBy ? undefined : form.reviewedBy,
    }
    try {
      if (editingId) await adminApi.patch(`/articles/${editingId}`, body)
      else await adminApi.post('/articles', body)
      setShowForm(false); await load()
    } catch (err) { alert(String(err)) } finally { setSaving(false) }
  }

  async function remove(id: string, title: string) {
    if (!confirm(`Delete article "${title}"?`)) return
    try { await adminApi.del(`/articles/${id}`); await load() } catch (e) { alert(String(e)) }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Knowledge articles</h1>
          <p className="text-gray-600 mt-1">{items.length} loaded</p>
        </div>
        {!showForm && !showBulk && (
          <div className="flex flex-wrap gap-2 justify-end">
            <button onClick={() => setShowReport((v) => !v)} className="px-4 py-2 border border-gray-300 rounded text-sm hover:bg-gray-50">
              {showReport ? 'Hide report' : 'Report'}
            </button>
            <button onClick={() => setShowBulk(true)} className="px-4 py-2 border border-kerala-700 text-kerala-700 rounded text-sm hover:bg-kerala-50">
              Upload many posters
            </button>
            <button onClick={() => { setEditingId(null); setForm({ ...empty }); setShowForm(true) }} className="px-4 py-2 bg-kerala-700 text-white rounded text-sm hover:bg-kerala-800">
              + New article
            </button>
          </div>
        )}
      </header>

      {error && <div className="p-3 rounded bg-red-50 text-red-800 text-sm">{error}</div>}

      {showReport && <ArticleReport articles={items} />}

      {!showForm && <QuestionsAdmin />}

      {showBulk && <BulkPosterUpload categories={CATEGORIES} onPublished={load} onClose={() => setShowBulk(false)} />}

      {showForm && (
        <EntityFormShell title="article" isEditing={!!editingId} onSubmit={save} onCancel={() => setShowForm(false)} saving={saving}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Title *">
              <input required className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Category *">
              <select required className={inputClass} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">— select —</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Language">
              <select className={inputClass} value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
          </div>
          <PosterField
            url={form.featuredImage}
            onChange={(url) => setForm((f) => ({ ...f, featuredImage: url }))}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
            Show as the featured banner on the articles page
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Status">
              <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="published">Published</option>
                <option value="draft">Draft (only admins see it)</option>
                <option value="pending_review">Waiting for approval</option>
              </select>
            </Field>
            <Field label="Publish date and time (optional)">
              <input type="datetime-local" className={inputClass} value={form.publishedAt} onChange={(e) => setForm({ ...form, publishedAt: e.target.value })} />
            </Field>
            <Field label="Reviewed by (doctor's name)">
              <input className={inputClass} maxLength={120} value={form.reviewedBy} onChange={(e) => setForm({ ...form, reviewedBy: e.target.value })} placeholder="Leave empty if not reviewed" />
            </Field>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <Field label="Series name (optional, same spelling for every part)">
                <input className={inputClass} list="series-names" maxLength={120} value={form.series} onChange={(e) => setForm({ ...form, series: e.target.value })} placeholder="7 days of better digestion" />
                <datalist id="series-names">
                  {[...new Set(items.map((a) => a.series).filter(Boolean))].map((n) => <option key={n} value={n!} />)}
                </datalist>
              </Field>
            </div>
            <Field label="Part number">
              <input type="number" min={0} max={999} className={inputClass} value={form.seriesPart || ''} onChange={(e) => setForm({ ...form, seriesPart: Number(e.target.value) || 0 })} />
            </Field>
          </div>
          {form.category === 'recipes' && !form.content.trim() && (
            <button type="button" className="text-sm text-kerala-700 underline" onClick={() => setForm({ ...form, content: '## Ingredients\n\n- \n\n## Method\n\n- \n\n## When to take it\n\n' })}>
              Insert recipe outline
            </button>
          )}
          <Field label="Source (book / paper / URL)">
            <input className={inputClass} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="Charaka Samhita, Sutrasthana 5.1" />
          </Field>
          <Field label={form.featuredImage ? 'Text or short caption (optional with a poster)' : 'Content (Markdown OK) *'}>
            <textarea ref={contentRef} rows={form.featuredImage ? 5 : 12} className={inputClass + ' font-mono text-xs'} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </Field>

          {/* Tabs */}
          <div className="border-t border-gray-100 pt-4">
            <div className="flex flex-wrap gap-2 mb-3">
              {(['content','seo','social'] as Tab[]).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-full border ${tab === t ? 'bg-kerala-700 text-white border-kerala-700' : 'bg-white text-gray-700 border-gray-200 hover:border-kerala-300'}`}
                >
                  {t === 'content' ? 'Image + AI' : t === 'seo' ? 'SEO' : 'Social preview'}
                </button>
              ))}
            </div>

            {tab === 'content' && (
              <div className="space-y-4">
                <ArticleImageUpload
                  onInsert={insertAtCursor}
                  onFeatured={(url, alt) => setForm((f) => ({ ...f, featuredImage: url, featuredImageAlt: alt }))}
                />
                <AiOptimizeButton
                  title={form.title}
                  content={form.content}
                  category={form.category}
                  onApply={(patch) => setForm((f) => ({
                    ...f,
                    ...(patch.title !== undefined            ? { title: patch.title } : {}),
                    ...(patch.seoDescription !== undefined   ? { seoDescription: patch.seoDescription } : {}),
                    ...(patch.seoKeywords !== undefined      ? { seoKeywords: patch.seoKeywords } : {}),
                    ...(patch.readTimeMinutes !== undefined  ? { readTimeMinutes: patch.readTimeMinutes } : {}),
                  }))}
                />
              </div>
            )}

            {tab === 'seo' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Featured image URL">
                  <input className={inputClass} value={form.featuredImage} onChange={(e) => setForm({ ...form, featuredImage: e.target.value })} placeholder="/api/uploads/…" />
                </Field>
                <Field label="Featured image alt (≤200 chars)">
                  <input className={inputClass} maxLength={200} value={form.featuredImageAlt} onChange={(e) => setForm({ ...form, featuredImageAlt: e.target.value })} />
                </Field>
                <Field label="SEO title (leave blank to use main title)">
                  <input className={inputClass} maxLength={200} value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} />
                </Field>
                <Field label="Meta description (≤160 chars)">
                  <input className={inputClass} maxLength={160} value={form.seoDescription} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} />
                </Field>
                <Field label="SEO keywords (comma-separated)">
                  <input className={inputClass} value={form.seoKeywords} onChange={(e) => setForm({ ...form, seoKeywords: e.target.value })} placeholder="ayurveda, panchakarma, ritucharya" />
                </Field>
                <Field label="Reading time (minutes)">
                  <input type="number" min={0} max={120} className={inputClass} value={form.readTimeMinutes} onChange={(e) => setForm({ ...form, readTimeMinutes: Number(e.target.value) || 0 })} />
                </Field>
              </div>
            )}

            {tab === 'social' && (
              <SocialPreview
                title={form.seoTitle || form.title || '(no title yet)'}
                description={form.seoDescription || 'Add a meta description in the SEO tab to preview here.'}
                featuredImage={form.featuredImage}
                authorName="AyurConnect"
              />
            )}
          </div>
        </EntityFormShell>
      )}

      <div className="bg-white border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Source</th>
              <th className="px-4 py-2.5">Lang</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Loading…</td></tr>}
            {!loading && items.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No articles yet.</td></tr>
            )}
            {items.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-2.5 font-medium">
                  <span className="flex items-center gap-2">
                    {a.featuredImage && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={a.featuredImage.replace('-1200.webp', '-400.webp')} alt="" loading="lazy" className="w-10 h-10 object-contain rounded bg-gray-50 shrink-0" />
                    )}
                    <a href={`/articles/${a.id}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{a.title}</a>
                    <StatusBadge status={a.status} publishedAt={a.publishedAt} />
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs">{a.category}</td>
                <td className="px-4 py-2.5 text-xs text-gray-500">{a.source ?? '—'}</td>
                <td className="px-4 py-2.5 text-xs uppercase">{a.language}</td>
                <td className="px-4 py-2.5 text-right space-x-3">
                  <button onClick={() => startEdit(a)} className="text-kerala-700 hover:underline text-xs">Edit</button>
                  <button onClick={() => remove(a.id, a.title)} className="text-red-600 hover:underline text-xs">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
