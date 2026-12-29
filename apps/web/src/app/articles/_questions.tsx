'use client'

import { useEffect, useState } from 'react'

type Question = { id: string; name: string | null; question: string; answer: string | null }
const field = 'w-full border border-gray-200 rounded-md px-3 py-2 text-sm'

/** Approved reader questions, plus a form to ask one. */
export function ArticleQuestions({ articleId }: { articleId: string }) {
  const [list, setList] = useState<Question[]>([])
  const [name, setName] = useState('')
  const [question, setQuestion] = useState('')
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/articles/${articleId}/questions`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { questions?: Question[] } | null) => setList(j?.questions ?? []))
      .catch(() => null)
  }, [articleId])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setState('busy'); setError(null)
    try {
      const r = await fetch(`/api/articles/${articleId}/questions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, question, website }),
      })
      if (r.ok) { setState('sent'); setQuestion(''); return }
      const j = await r.json().catch(() => null) as { error?: string } | null
      setError(j?.error ?? `Could not send (${r.status}).`)
    } catch { setError('Could not send. Check your connection and try again.') }
    setState('idle')
  }

  return (
    <section className="mt-8 pt-6 border-t border-gray-100">
      <h2 className="font-serif text-xl text-ink mb-3">Reader questions</h2>
      {list.map((q) => (
        <div key={q.id} className="mb-4 text-sm">
          <p className="font-semibold">{q.name || 'A reader'} asked:</p>
          <p className="whitespace-pre-line">{q.question}</p>
          {q.answer && <p className="mt-2 ml-3 pl-3 border-l-2 border-kerala-700 whitespace-pre-line"><strong>Answer:</strong> {q.answer}</p>}
        </div>
      ))}
      {state === 'sent' ? (
        <p className="rounded bg-emerald-50 text-emerald-900 p-3 text-sm">Thank you. Your question will appear after our team checks it.</p>
      ) : (
        <form onSubmit={send} className="space-y-2">
          <input className={field} maxLength={80} placeholder="Your name (optional)" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          <textarea required minLength={10} maxLength={1000} rows={3} className={field} placeholder="Ask about this article" aria-label="Your question" value={question} onChange={(e) => setQuestion(e.target.value)} />
          <input tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />
          <p className="text-xs text-gray-500">Questions can be published. Don&apos;t include phone numbers or private health details.</p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={state === 'busy'} className="px-4 py-2 rounded bg-kerala-700 text-white text-sm font-semibold disabled:opacity-50">
            {state === 'busy' ? 'Sending…' : 'Send question'}
          </button>
        </form>
      )}
    </section>
  )
}
