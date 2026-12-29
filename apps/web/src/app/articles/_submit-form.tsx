'use client'

import Link from 'next/link'
import { useState } from 'react'

const CATEGORIES = [['lifestyle', 'Lifestyle'], ['seasonal-health', 'Seasonal health'], ['research', 'Research'], ['classical-text', 'Classical texts'], ['recipes', 'Recipes']]
const field = 'w-full border border-gray-200 rounded-md px-3 py-2 text-sm'

/** Doctors send an article; an admin approves it before it is public. */
export function SubmitArticle() {
  const [form, setForm] = useState({ title: '', category: 'lifestyle', language: 'en', content: '' })
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setState('busy'); setError(null)
    try {
      const r = await fetch('/api/articles/submit', {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (r.ok) { setState('sent'); return }
      const j = await r.json().catch(() => null) as { error?: string } | null
      setError(r.status === 401 ? 'Please sign in with your doctor account first.' : j?.error ?? `Could not send (${r.status}).`)
    } catch { setError('Could not send. Check your connection and try again.') }
    setState('idle')
  }

  if (state === 'sent') {
    return <p className="mb-8 rounded-card bg-emerald-50 border border-emerald-200 p-5 text-emerald-900">Thank you. Your article will appear after our team approves it.</p>
  }

  return (
    <form onSubmit={send} className="mb-8 bg-white border border-gray-100 rounded-card shadow-card p-5 space-y-3">
      <h2 className="font-serif text-xl text-ink">Write an article</h2>
      <p className="text-sm text-muted">For verified doctors. <Link href="/sign-in?next=/articles%3Fwrite%3D1" className="text-kerala-700 underline">Sign in</Link> first.</p>
      <input required maxLength={200} className={field} placeholder="Title" aria-label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <div className="flex gap-3">
        <select className={field} aria-label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {CATEGORIES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select className={field} aria-label="Language" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
          <option value="en">English</option>
          <option value="ml">മലയാളം</option>
        </select>
      </div>
      <textarea required minLength={200} maxLength={30000} rows={10} className={field} placeholder="Your article (at least 200 characters)" aria-label="Article text" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={state === 'busy'} className="px-4 py-2 rounded bg-kerala-700 text-white text-sm font-semibold disabled:opacity-50">
        {state === 'busy' ? 'Sending…' : 'Send for approval'}
      </button>
    </form>
  )
}
