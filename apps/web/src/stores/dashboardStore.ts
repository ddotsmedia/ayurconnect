// Zustand store — admin dashboard counts + queue snapshot.
//
// Note: /admin/page.tsx (the primary dashboard) is a Next.js Server
// Component that fetches synchronously via `nextHeaders()` and cannot
// consume a client-side store. This store is scaffolded for the case
// where a future client-side widget wants the same data (e.g. a homepage
// dashboard shell that revalidates without a full route re-render).
// Ships now with zero consumers by design.

import { create } from 'zustand'

export type DashboardCounts = Record<string, number>

export type QueueCounts = {
  doctors:   { pending: number; needsInfo: number; flagged: number; total: number }
  hospitals: { pending: number; needsInfo: number; flagged: number; total: number }
}

type DashboardState = {
  todayMetrics:   DashboardCounts | null
  recentActivity: QueueCounts | null
  loading:        boolean
  error:          string | null
  lastLoadedAt:   number | null
  fetch:          () => Promise<void>
  reset:          () => void
}

async function getJson<T>(path: string): Promise<T | null> {
  const res = await fetch(path, { credentials: 'include', signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`)
  const ct = res.headers.get('content-type') ?? ''
  if (!ct.includes('application/json')) return null
  return (await res.json()) as T
}

export const useDashboardStore = create<DashboardState>((set) => ({
  todayMetrics:   null,
  recentActivity: null,
  loading:        false,
  error:          null,
  lastLoadedAt:   null,

  fetch: async () => {
    set({ loading: true, error: null })
    try {
      // Parallel — each degrades independently.
      const [stats, queue] = await Promise.all([
        getJson<{ counts: DashboardCounts }>('/api/admin/stats').catch(() => null),
        getJson<QueueCounts>('/api/hospitals/_admin/queue-counts').catch(() => null),
      ])
      set({
        todayMetrics:   stats?.counts ?? null,
        recentActivity: queue,
        loading: false,
        error: null,
        lastLoadedAt: Date.now(),
      })
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : String(e) })
    }
  },

  reset: () => set({ todayMetrics: null, recentActivity: null, loading: false, error: null, lastLoadedAt: null }),
}))
