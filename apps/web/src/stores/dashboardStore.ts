// Zustand store — admin dashboard counts + queue snapshot.
//
// Note: /admin/page.tsx (the primary dashboard) is a Next.js Server
// Component that fetches synchronously via `nextHeaders()` and cannot
// consume a client-side store. This store is scaffolded for the case
// where a future client-side widget wants the same data (e.g. a homepage
// dashboard shell that revalidates without a full route re-render).
// Ships now with zero consumers by design.

import { create } from 'zustand'
import { trpcVanilla } from '../trpc/client'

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

export const useDashboardStore = create<DashboardState>((set) => ({
  todayMetrics:   null,
  recentActivity: null,
  loading:        false,
  error:          null,
  lastLoadedAt:   null,

  fetch: async () => {
    set({ loading: true, error: null })
    try {
      // Migrated to tRPC (Phase 3). One typed round trip replaces the
      // two parallel REST fetches — the procedure now runs both queries
      // server-side and returns the combined shape.
      const result = await trpcVanilla.admin.dashboard.get.query()
      set({
        todayMetrics:   result.todayMetrics as unknown as DashboardCounts,
        recentActivity: result.recentActivity as unknown as QueueCounts,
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
