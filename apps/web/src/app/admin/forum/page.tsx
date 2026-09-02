'use client'

// Forum moderation queue — Posts + Comments.
// New behaviour (2026-09-02): every new forum submission lands in `pending`
// via migration 20260902000000_add_ugc_moderation. This page lets admins
// approve / reject with a required reason. Approved content becomes visible
// on the public forum; rejected content stays hidden with the reason stored
// on moderationReason for audit.

import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../../lib/admin-api'

type Counts = { pending: number; approved: number; rejected: number }
type Status = 'pending' | 'approved' | 'rejected' | 'all'

type Post = {
  id: string
  title: string
  content: string
  category: string
  language: string
  createdAt: string
  moderationStatus: string
  moderationReason: string | null
  user: { id: string; name: string | null; email: string }
  _count: { comments: number; upvotes: number }
}

type Comment = {
  id: string
  content: string
  createdAt: string
  moderationStatus: string
  moderationReason: string | null
  user: { id: string; name: string | null; email: string }
  post: { id: string; title: string }
}

const STATUS_TABS: Status[] = ['pending', 'approved', 'rejected', 'all']

export default function ForumAdminPage() {
  const [tab,      setTab]      = useState<'posts' | 'comments'>('posts')
  const [status,   setStatus]   = useState<Status>('pending')
  const [posts,    setPosts]    = useState<Post[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [postCounts,    setPostCounts]    = useState<Counts>({ pending: 0, approved: 0, rejected: 0 })
  const [commentCounts, setCommentCounts] = useState<Counts>({ pending: 0, approved: 0, rejected: 0 })
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      if (tab === 'posts') {
        const data = await adminApi.get<{ posts: Post[]; counts: Counts }>(`/admin/forum/posts?status=${status}&limit=100`)
        setPosts(data.posts); setPostCounts(data.counts)
      } else {
        const data = await adminApi.get<{ comments: Comment[]; counts: Counts }>(`/admin/forum/comments?status=${status}&limit=100`)
        setComments(data.comments); setCommentCounts(data.counts)
      }
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }, [tab, status])

  useEffect(() => { void load() }, [load])

  async function approve(kind: 'posts' | 'comments', id: string) {
    try { await adminApi.post(`/admin/forum/${kind}/${id}/approve`, {}); await load() } catch (e) { alert(String(e)) }
  }
  async function reject(kind: 'posts' | 'comments', id: string, label: string) {
    const reason = prompt(`Reject "${label}" — reason (visible in audit log, ≥10 chars):`)?.trim()
    if (!reason || reason.length < 10) return
    try { await adminApi.post(`/admin/forum/${kind}/${id}/reject`, { reason }); await load() } catch (e) { alert(String(e)) }
  }

  const counts = tab === 'posts' ? postCounts : commentCounts

  return (
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <div>
          <h1 className="text-3xl font-bold">Forum moderation</h1>
          <p className="text-gray-600 mt-1 text-sm">Review user-generated posts and comments before they appear on the public forum.</p>
        </div>
        <div className="text-xs text-gray-500">
          Posts pending: <span className="font-semibold text-amber-700">{postCounts.pending}</span>
          {' · '}
          Comments pending: <span className="font-semibold text-amber-700">{commentCounts.pending}</span>
        </div>
      </header>

      {/* Kind tabs */}
      <div className="flex gap-1 border-b">
        {(['posts', 'comments'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === k ? 'border-kerala-700 text-kerala-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
          >
            {k === 'posts' ? 'Posts' : 'Comments'}
          </button>
        ))}
      </div>

      {/* Status tabs */}
      <div className="flex gap-2 text-sm">
        {STATUS_TABS.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-full border ${status === s ? 'bg-kerala-700 text-white border-kerala-700' : 'bg-white text-gray-600 border-gray-200 hover:border-kerala-300'}`}
          >
            {s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}
            {s !== 'all' && (
              <span className={`ml-1.5 text-xs ${status === s ? 'text-white/80' : 'text-gray-400'}`}>
                {counts[s]}
              </span>
            )}
          </button>
        ))}
      </div>

      {error && <div className="p-3 rounded bg-red-50 text-red-800 text-sm">{error}</div>}

      <div className="bg-white border rounded-lg divide-y">
        {loading && <div className="px-4 py-8 text-center text-gray-500">Loading…</div>}
        {!loading && tab === 'posts' && posts.length === 0 && <div className="px-4 py-8 text-center text-gray-500">No {status === 'all' ? '' : status} posts.</div>}
        {!loading && tab === 'comments' && comments.length === 0 && <div className="px-4 py-8 text-center text-gray-500">No {status === 'all' ? '' : status} comments.</div>}

        {tab === 'posts' && posts.map((p) => (
          <ItemRow
            key={p.id}
            title={p.title}
            meta={`${p.category} · ${p.language.toUpperCase()} · by ${p.user?.name ?? p.user?.email ?? '?'} · ${new Date(p.createdAt).toLocaleDateString()} · ${p._count.comments} comments · ${p._count.upvotes} upvotes`}
            body={p.content}
            status={p.moderationStatus}
            reason={p.moderationReason}
            onApprove={p.moderationStatus !== 'approved' ? () => approve('posts', p.id) : null}
            onReject={p.moderationStatus !== 'rejected' ? () => reject('posts', p.id, p.title) : null}
          />
        ))}

        {tab === 'comments' && comments.map((c) => (
          <ItemRow
            key={c.id}
            title={`On "${c.post.title}"`}
            meta={`by ${c.user?.name ?? c.user?.email ?? '?'} · ${new Date(c.createdAt).toLocaleDateString()}`}
            body={c.content}
            status={c.moderationStatus}
            reason={c.moderationReason}
            onApprove={c.moderationStatus !== 'approved' ? () => approve('comments', c.id) : null}
            onReject={c.moderationStatus !== 'rejected' ? () => reject('comments', c.id, c.content.slice(0, 60)) : null}
          />
        ))}
      </div>
    </div>
  )
}

function ItemRow({
  title, meta, body, status, reason, onApprove, onReject,
}: {
  title: string
  meta: string
  body: string
  status: string
  reason: string | null
  onApprove: (() => void) | null
  onReject: (() => void) | null
}) {
  const statusColour =
    status === 'approved' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
    status === 'rejected' ? 'bg-red-50 text-red-800 border-red-200' :
                            'bg-amber-50 text-amber-800 border-amber-200'
  return (
    <div className="p-4 flex items-start justify-between gap-4">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${statusColour}`}>{status}</span>
          <span className="text-xs text-gray-500">{meta}</span>
        </div>
        <h3 className="font-semibold text-base">{title}</h3>
        <p className="text-sm text-gray-700 mt-1 whitespace-pre-line line-clamp-6">{body}</p>
        {reason && (
          <p className="mt-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded px-2 py-1">
            <span className="font-semibold">Reason:</span> {reason}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2 shrink-0">
        {onApprove && <button onClick={onApprove} className="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700">Approve</button>}
        {onReject  && <button onClick={onReject}  className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700">Reject</button>}
      </div>
    </div>
  )
}
