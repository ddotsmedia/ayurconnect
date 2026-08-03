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

async function requestAnalytics(range?: AnalyticsRange): Promise<AnalyticsData> {
  const qs = range && range !== 'all' ? `?range=${range}` : ''
  const res = await fetch(`/api/admin/analytics${qs}`, {
    credentials: 'include',
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`analytics HTTP ${res.status}`)
  const ct = res.headers.get('content-type') ?? ''
  if (!ct.includes('application/json')) throw new Error('analytics: non-JSON response')
  return await res.json() as AnalyticsData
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
