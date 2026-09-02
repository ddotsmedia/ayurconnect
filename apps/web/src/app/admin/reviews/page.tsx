'use client'

// Review moderation queue.
// Since 2026-09-02, every new (or edited) review lands in `pending` and is
// filtered out of the public directory listings + star averages at all 14
// aggregate call sites — see migration 20260902000000_add_ugc_moderation.
// Approve here to make a review public and count it toward the doctor /
// hospital rating. Reject with a reason to keep it hidden with an audit trail.

import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../../lib/admin-api'

type Status = 'pending' | 'approved' | 'rejected' | 'all'
type Review = {
  id: string
  rating: number
  comment: string | null
  createdAt: string
  moderationStatus: string
  moderationReason: string | null
  user:     { id: string; name: string | null; email: string }
  doctor:   { id: string; name: string } | null
  hospital: { id: string; name: string } | null
}

const STATUS_TABS: Status[] = ['pending', 'approved', 'rejected', 'all']

export default function ReviewsAdminPage() {
  const [status,  setStatus]  = useState<Status>('pending')
  const [reviews, setReviews] = useState<Review[]>([])
  const [total,   setTotal]   = useState(0)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const data = await adminApi.get<{ reviews: Review[]; pagination: { total: number } }>(`/reviews?status=${status}&limit=100`)
      setReviews(data.reviews); setTotal(data.pagination.total)
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }, [status])
  useEffect(() => { void load() }, [load])

  async function approve(id: string) {
    try {
      // reviews.ts admin REST doesn't have approve/reject — we call the tRPC
      // route via its HTTP shape. tRPC/adapters/fastify mounts at /trpc, so
      // /api/trpc/admin.reviewModeration.approve with the standard batch=1
      // JSON body works. But simpler: exercise the same-shape REST fallback
      // that admin-forum.ts uses. Since none exists for reviews, we PATCH
      // directly via the existing reviews DELETE-style admin surface won't
      // work either. Simplest path: call the tRPC endpoint.
      await callTrpc('admin.reviewModeration.approve', { id })
      await load()
    } catch (e) { alert(String(e)) }
  }
  async function reject(id: string, label: string) {
    const reason = prompt(`Reject review "${label}" — reason (≥10 chars):`)?.trim()
    if (!reason || reason.length < 10) return
    try { await callTrpc('admin.reviewModeration.reject', { id, reason }); await load() } catch (e) { alert(String(e)) }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold">Review moderation</h1>
          <p className="text-gray-600 mt-1 text-sm">
            Star averages on doctor / hospital pages count only <em>approved</em> reviews.
            Approve to publish; reject with a reason to keep hidden.
          </p>
        </div>
        <div className="text-xs text-gray-500">{total} total in view</div>
      </header>

      <div className="flex gap-2 text-sm">
        {STATUS_TABS.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-full border ${status === s ? 'bg-kerala-700 text-white border-kerala-700' : 'bg-white text-gray-600 border-gray-200 hover:border-kerala-300'}`}
          >
            {s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {error && <div className="p-3 rounded bg-red-50 text-red-800 text-sm">{error}</div>}

      <div className="bg-white border rounded-lg divide-y">
        {loading && <div className="px-4 py-8 text-center text-gray-500">Loading…</div>}
        {!loading && reviews.length === 0 && <div className="px-4 py-8 text-center text-gray-500">No {status === 'all' ? '' : status} reviews.</div>}
        {reviews.map((r) => {
          const target = r.doctor ? `Doctor: ${r.doctor.name}` : r.hospital ? `Hospital: ${r.hospital.name}` : 'Unknown target'
          const statusColour =
            r.moderationStatus === 'approved' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
            r.moderationStatus === 'rejected' ? 'bg-red-50 text-red-800 border-red-200' :
                                                'bg-amber-50 text-amber-800 border-amber-200'
          return (
            <div key={r.id} className="p-4 flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${statusColour}`}>{r.moderationStatus}</span>
                  <span className="text-amber-500 text-sm">{'★'.repeat(r.rating)}<span className="text-gray-300">{'★'.repeat(5 - r.rating)}</span></span>
                  <span className="text-xs text-gray-500">
                    {target} · by {r.user?.name ?? r.user?.email ?? '?'} · {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {r.comment && <p className="text-sm text-gray-700 mt-1 whitespace-pre-line line-clamp-6">{r.comment}</p>}
                {!r.comment && <p className="text-sm text-gray-400 italic">(no written comment — rating only)</p>}
                {r.moderationReason && (
                  <p className="mt-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded px-2 py-1">
                    <span className="font-semibold">Reason:</span> {r.moderationReason}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                {r.moderationStatus !== 'approved' && <button onClick={() => approve(r.id)} className="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700">Approve</button>}
                {r.moderationStatus !== 'rejected' && <button onClick={() => reject(r.id, r.comment?.slice(0, 40) ?? `${r.rating}★`)} className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700">Reject</button>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// tRPC-over-HTTP shim: sends a mutation input in the shape @trpc/server's
// fastify adapter accepts, without pulling in the full @trpc/client here.
// Keeps this page zero-added-deps (same pattern as adminApi.post).
async function callTrpc(procedure: string, input: unknown): Promise<unknown> {
  const res = await fetch(`/api/trpc/${procedure}`, {
    method:  'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body:    JSON.stringify({ json: input }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const err = (body as { error?: { message?: string } })?.error?.message ?? `HTTP ${res.status}`
    throw new Error(err)
  }
  return (body as { result?: { data?: { json?: unknown } } })?.result?.data?.json
}
