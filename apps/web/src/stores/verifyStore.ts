// Zustand store — verification queue data + approve/reject actions.
//
// Scope decision: this store owns cross-render DATA (doctors, hospitals,
// counts). UI state (which tab is active, search box text, modal state,
// per-row busy indicators) stays as local useState in the page — that
// state is ephemeral per-tab and does not benefit from a global store.
//
// Only approve + reject are exposed here per the Phase 1B spec. The
// verify page also calls request-info / flag / note / reset via
// adminApi.post directly; moving those into the store is a follow-up.

import { create } from 'zustand'

export type Resource = 'doctor' | 'hospital'
export type QueueStatus = 'pending' | 'needs-info' | 'flagged' | 'approved' | 'declined' | 'all'

// Minimal shape — real Doctor / Hospital rows include many more fields, but
// the store doesn't care about them; the page still types its own detail
// shape when it consumes items. Kept loose so we don't have to duplicate
// the full Prisma type here.
export type QueueDoctor   = { id: string; name: string } & Record<string, unknown>
export type QueueHospital = { id: string; name: string } & Record<string, unknown>

export type CountsBreakdown = {
  doctors:   { pending: number; needsInfo: number; flagged: number; total: number }
  hospitals: { pending: number; needsInfo: number; flagged: number; total: number }
}

type VerifyState = {
  doctors:      QueueDoctor[]
  hospitals:    QueueHospital[]
  counts:       CountsBreakdown | null
  loading:      boolean
  error:        string | null
  lastLoadedAt: number | null

  fetch:   (resource: Resource, status: QueueStatus, q?: string) => Promise<void>
  approve: (resource: Resource, id: string) => Promise<void>
  reject:  (resource: Resource, id: string, reason: string) => Promise<void>
  reset:   () => void
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    signal: AbortSignal.timeout(15_000),
    ...init,
    headers: {
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`${path} → HTTP ${res.status}${text ? ` — ${text.slice(0, 200)}` : ''}`)
  }
  return (await res.json()) as T
}

export const useVerifyStore = create<VerifyState>((set, get) => ({
  doctors:      [],
  hospitals:    [],
  counts:       null,
  loading:      false,
  error:        null,
  lastLoadedAt: null,

  fetch: async (resource, status, q) => {
    set({ loading: true, error: null })
    try {
      const params = new URLSearchParams({ status, ...(q ? { q } : {}) })
      if (resource === 'doctor') {
        const [data, c] = await Promise.all([
          requestJson<{ doctors: QueueDoctor[] }>(`/api/doctors/_admin/queue?${params}`),
          requestJson<CountsBreakdown>('/api/hospitals/_admin/queue-counts').catch(() => null),
        ])
        set({ doctors: data.doctors ?? [], counts: c ?? get().counts, loading: false, lastLoadedAt: Date.now() })
      } else {
        const [data, c] = await Promise.all([
          requestJson<{ hospitals: QueueHospital[] }>(`/api/hospitals/_admin/queue?${params}`),
          requestJson<CountsBreakdown>('/api/hospitals/_admin/queue-counts').catch(() => null),
        ])
        set({ hospitals: data.hospitals ?? [], counts: c ?? get().counts, loading: false, lastLoadedAt: Date.now() })
      }
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : String(e) })
    }
  },

  approve: async (resource, id) => {
    try {
      await requestJson(`/api/${resource}s/${id}/approve`, { method: 'POST', body: JSON.stringify({}) })
      // Optimistic: drop the row from the current list so the UI reflects
      // the action immediately. Caller can still call fetch() to reconcile.
      set((s) => resource === 'doctor'
        ? { doctors:   s.doctors.filter((d) => d.id !== id) }
        : { hospitals: s.hospitals.filter((h) => h.id !== id) })
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e) })
      throw e   // re-throw so the page can show its own toast/inline error
    }
  },

  reject: async (resource, id, reason) => {
    try {
      await requestJson(`/api/${resource}s/${id}/decline`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
      set((s) => resource === 'doctor'
        ? { doctors:   s.doctors.filter((d) => d.id !== id) }
        : { hospitals: s.hospitals.filter((h) => h.id !== id) })
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e) })
      throw e
    }
  },

  reset: () => set({ doctors: [], hospitals: [], counts: null, loading: false, error: null, lastLoadedAt: null }),
}))
