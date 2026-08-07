// Zustand store — UI filter state for the admin analytics page.
//
// Kept separate from analyticsStore so filter changes (dateRange, toggles)
// don't invalidate memoisation of consumers that only care about `data`
// or `loading`. Consumers read one store at a time via a selector.

import { create } from 'zustand'
import type { AnalyticsRange } from './analyticsStore'

// The set of metric groups that can be shown/hidden. All are visible by
// default; the UI can toggle any subset off. Store field exists so future
// metric-picker UIs can wire up without a store refactor.
export type MetricKey =
  | 'headline'
  | 'verificationQueue'
  | 'funnel'
  | 'signups'
  | 'usersByRole'
  | 'doctorsByDistrict'
  | 'topSearches'
  | 'eventsByName'
  | 'apptsByStatus'

export const ALL_METRICS: readonly MetricKey[] = [
  'headline', 'verificationQueue', 'funnel', 'signups',
  'usersByRole', 'doctorsByDistrict', 'topSearches',
  'eventsByName', 'apptsByStatus',
]

// Sensible refresh interval bounds. 15s minimum to avoid hammering the
// backend when someone leaves the page open with autoRefresh on. 5 min
// default matches the site's data-freshness pattern elsewhere.
export const MIN_REFRESH_INTERVAL_MS =  15_000
export const DEFAULT_REFRESH_INTERVAL_MS = 5 * 60_000

type FiltersState = {
  dateRange:        AnalyticsRange
  selectedMetrics:  MetricKey[]
  autoRefresh:      boolean
  refreshInterval:  number   // milliseconds
  setDateRange:     (r: AnalyticsRange) => void
  setSelectedMetrics: (m: MetricKey[]) => void
  toggleMetric:     (m: MetricKey) => void
  setAutoRefresh:   (on: boolean) => void
  setRefreshInterval: (ms: number) => void
  reset:            () => void
}

const initial = {
  dateRange:       '30d' as AnalyticsRange,
  selectedMetrics: [...ALL_METRICS] as MetricKey[],
  autoRefresh:     false,
  refreshInterval: DEFAULT_REFRESH_INTERVAL_MS,
}

export const useFiltersStore = create<FiltersState>((set) => ({
  ...initial,

  setDateRange:       (dateRange) => set({ dateRange }),
  setSelectedMetrics: (selectedMetrics) => set({ selectedMetrics }),

  toggleMetric: (m) => set((s) => ({
    selectedMetrics: s.selectedMetrics.includes(m)
      ? s.selectedMetrics.filter((k) => k !== m)
      : [...s.selectedMetrics, m],
  })),

  setAutoRefresh: (autoRefresh) => set({ autoRefresh }),

  setRefreshInterval: (ms) => set({
    refreshInterval: Math.max(ms, MIN_REFRESH_INTERVAL_MS),
  }),

  reset: () => set(initial),
}))
