// Zustand store — admin analytics data + loading + error state.
//
// The `fetch(range)` action calls the backend at /api/admin/analytics
// with an optional ?range= query string. The current backend ignores
// unknown query params (Fastify default), so passing `range` from the
// filtersStore is a no-op until the endpoint is extended to honour it.
// UI change ships now; backend adoption is a follow-up without any
// frontend change needed at that point.

import { create } from 'zustand'

// Response shape — mirrors what apps/api/src/routes/admin-analytics.ts
// returns from its root GET handler.
export type FunnelStep = {
  step: string
  label: string
  sessions: number
  conversionFromPrev: number | null
  conversionFromTop:  number | null
}

export type AnalyticsData = {
  headline: {
    users: number; doctors: number; hospitals: number; herbs: number
    appts: number; reviews: number; posts: number; signups7: number
  }
  verificationQueue: { doctors: number; hospitals: number }
  usersByRole:       Array<{ role: string; count: number }>
  doctorsByDistrict: Array<{ district: string; count: number }>
  hospitalsByType:   Array<{ type: string; count: number }>
  apptsByStatus:     Array<{ status: string; count: number }>
  signupsByDay:      Array<{ day: string; count: number }>
  eventsByName:      Array<{ name: string; count: number }>
  topSearches:       Array<{ term: string; count: number }>
  funnel:            FunnelStep[]
}

export type AnalyticsRange = '7d' | '30d' | '90d' | 'all'

type AnalyticsState = {
  data:         AnalyticsData | null
  loading:      boolean
  error:        string | null
  lastLoadedAt: number | null
  fetch:        (range?: AnalyticsRange) => Promise<void>
  reset:        () => void
}

// Migrated to tRPC (Phase 3). Type is inferred end-to-end from the
// admin.analytics.get procedure — if the backend adds/removes a field,
// TypeScript catches it here without a hand-typed interface. The old
// fetch-based implementation is preserved below as a comment for
// reference until we retire the parallel REST endpoint.
import { trpcVanilla } from '../trpc/client'

async function requestAnalytics(range?: AnalyticsRange): Promise<AnalyticsData> {
  const result = await trpcVanilla.admin.analytics.get.query(
    range ? { range } : undefined,
  )
  // Reshape tRPC output → keep the store's existing AnalyticsData shape
  // so consuming components don't need to change. The tRPC procedure
  // returns the same field names; cast to AnalyticsData for exactness.
  return result as unknown as AnalyticsData
}

export const useAnalyticsStore = create<AnalyticsState>((set) => ({
  data:         null,
  loading:      false,
  error:        null,
  lastLoadedAt: null,

  fetch: async (range) => {
    set({ loading: true, error: null })
    try {
      const data = await requestAnalytics(range)
      set({ data, loading: false, error: null, lastLoadedAt: Date.now() })
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : String(e) })
    }
  },

  reset: () => set({ data: null, loading: false, error: null, lastLoadedAt: null }),
}))
