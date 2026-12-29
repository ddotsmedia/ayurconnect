'use client'

import { useEffect, useState } from 'react'
import { adminApi } from '../../../lib/admin-api'
import { inputClass } from '../../../components/admin/entity-form-shell'

type Q = {
  id: string
  articleId: string
  name: string | null
  question: string
  answer: string | null
  status: string
  article: { title: string }
}

/** Approve, answer or delete reader questions. */
export function QuestionsAdmin() {
  const [list, setList] = useState<Q[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [open, setOpen] = useState(false)

  const load = () =>
    adminApi.get<{ questions: Q[] }>('/articles/questions/manage')
      .then((d) => setList(d.questions))
      .catch(() => null)
  useEffect(() => { load() }, [])

  async function run(action: () => Promise<unknown>) {
    try { await action(); await load() } catch (e) { alert(String(e)) }
  }

  if (!list.length) return null
  const waiting = list.filter((q) => q.status === 'pending').length

  return (
    <div className="bg-white border rounded-lg p-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className="font-semibold text-sm">
        {open ? '▾' : '▸'} Reader questions{waiting ? ` (${waiting} waiting)` : ''}
      </button>
      {open && (
        <ul className="mt-3 space-y-3">
          {list.map((q) => (
            <li key={q.id} className="border rounded-md p-3 text-sm space-y-2">
              <p className="text-xs text-gray-500">{q.article.title} · {q.name || 'A reader'} · {q.status === 'approved' ? 'Public' : 'Waiting'}</p>
              <p className="whitespace-pre-line">{q.question}</p>
              <textarea className={inputClass} rows={2} placeholder="Answer (optional)" aria-label="Answer" value={answers[q.id] ?? q.answer ?? ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} />
              <div className="flex gap-3 text-xs">
                <button type="button" className="text-kerala-700 font-semibold hover:underline" onClick={() => run(() => adminApi.patch(`/articles/questions/${q.id}`, { status: 'approved', answer: answers[q.id] ?? q.answer ?? '' }))}>
                  {q.status === 'approved' ? 'Save' : 'Approve and publish'}
                </button>
                {q.status === 'approved' && (
                  <button type="button" className="hover:underline" onClick={() => run(() => adminApi.patch(`/articles/questions/${q.id}`, { status: 'pending' }))}>Hide</button>
                )}
                <button type="button" className="text-red-600 hover:underline" onClick={() => { if (confirm('Delete this question?')) run(() => adminApi.del(`/articles/questions/${q.id}`)) }}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
