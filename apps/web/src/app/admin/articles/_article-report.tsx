'use client'

type Row = {
  id: string
  title: string
  status?: string
  publishedAt?: string | null
  viewCount?: number
  likeCount?: number
  shareCount?: number
}

/** Value for a datetime-local input, in the admin's own time zone. */
export function toLocalInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function StatusBadge({ status, publishedAt }: { status?: string; publishedAt?: string | null }) {
  const scheduled = status === 'published' && publishedAt && new Date(publishedAt) > new Date()
  const label = scheduled
    ? `Scheduled ${new Date(publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
    : status === 'draft' ? 'Draft'
    : status === 'pending_review' ? 'Needs approval'
    : null
  if (!label) return null
  return <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">{label}</span>
}

export function ArticleReport({ articles }: { articles: Row[] }) {
  const sum = (k: 'viewCount' | 'likeCount' | 'shareCount') => articles.reduce((n, a) => n + (a[k] ?? 0), 0)
  const top = [...articles].sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0)).slice(0, 15)

  return (
    <div className="bg-white border rounded-lg p-4">
      <div className="flex flex-wrap gap-6 mb-3 text-sm">
        <span><strong className="text-lg">{sum('viewCount')}</strong> views</span>
        <span><strong className="text-lg">{sum('likeCount')}</strong> likes</span>
        <span><strong className="text-lg">{sum('shareCount')}</strong> shares</span>
      </div>
      <table className="w-full text-sm">
        <thead className="text-left text-gray-600">
          <tr><th className="py-1">Most read</th><th className="text-right">Views</th><th className="text-right">Likes</th><th className="text-right">Shares</th></tr>
        </thead>
        <tbody className="divide-y">
          {top.map((a) => (
            <tr key={a.id}>
              <td className="py-1.5 pr-2">{a.title}</td>
              <td className="text-right">{a.viewCount ?? 0}</td>
              <td className="text-right">{a.likeCount ?? 0}</td>
              <td className="text-right">{a.shareCount ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
