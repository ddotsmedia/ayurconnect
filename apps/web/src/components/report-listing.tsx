'use client'

import { useState } from 'react'
import { Flag } from 'lucide-react'

// "Report wrong information" on doctor and hospital profiles. Uses the public
// feedback endpoint, so reports show up in /admin/feedback.
export function ReportListing({ name, path }: { name: string; path: string }) {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState('')
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState('sending'); setError('')
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Listing visitor',
          email: email.trim() || undefined,
          category: 'complaint',
          subject: `Wrong information: ${name}`,
          message: `Listing: https://ayurconnect.com${path}\n\n${details.trim()}`,
          page: path,
        }),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? 'Could not send the report.')
      }
      setState('sent')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the report.')
      setState('idle')
    }
  }

  if (state === 'sent') return <p className="text-sm text-kerala-700">Thank you. We will check this listing.</p>

  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex items-center gap-2 text-sm text-gray-500 hover:text-red-600">
        <Flag className="w-4 h-4" /> Report wrong information
      </button>
      {open && (
        <form onSubmit={submit} className="mt-2 space-y-2">
          <textarea required minLength={5} maxLength={2000} rows={3} value={details} onChange={(e) => setDetails(e.target.value)}
            aria-label="What is wrong?" placeholder="What is wrong?" className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            aria-label="Your email (optional)" placeholder="Your email (optional)" className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md" />
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button type="submit" disabled={state === 'sending'} className="px-4 py-2 text-sm font-semibold bg-kerala-600 text-white rounded-md disabled:opacity-60">
            {state === 'sending' ? 'Sending…' : 'Send report'}
          </button>
        </form>
      )}
    </div>
  )
}
