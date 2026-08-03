// Zustand store — admin site settings (currently: social links, contact
// info, brand text — NOT the "notifications/theme/language/timezone/
// autoLogout" set the spec mentions; those categories don't exist on
// this platform). Store shape mirrors the actual /api/site-settings
// key-value dict: Record<string, string>.
//
// updateSetting(key, value) updates local values in-memory AND schedules
// a debounced auto-save. Rapid successive edits to the same field batch
// into a single PATCH. save() is exposed for the "Save now" button OR to
// force a flush before the user navigates away.

import { create } from 'zustand'

export type SettingsValues = Record<string, string>

const DEBOUNCE_MS = 800

type SettingsState = {
  values:      SettingsValues
  loading:     boolean
  saving:      boolean
  savedAt:     string | null   // ISO time string for UI display
  errors:      Record<string, string>   // per-key + `_global`
  dirtyKeys:   Set<string>     // keys changed since last successful save

  fetch:         () => Promise<void>
  updateSetting: (key: string, value: string) => void
  save:          () => Promise<void>
  reset:         () => void
}

// Debounce timer lives at module scope so multiple updateSetting calls
// coalesce. Using globalThis for testability + no memory leak on HMR.
let saveTimer: ReturnType<typeof setTimeout> | null = null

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
  const json = await res.json().catch(() => ({})) as Record<string, unknown>
  if (!res.ok) throw Object.assign(new Error(`${path} → HTTP ${res.status}`), { payload: json })
  return json as T
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  values:    {},
  loading:   true,
  saving:    false,
  savedAt:   null,
  errors:    {},
  dirtyKeys: new Set<string>(),

  fetch: async () => {
    set({ loading: true, errors: {} })
    try {
      // The /site-settings read endpoint is public (no /admin/ prefix) —
      // matches the current page's implementation.
      const data = await requestJson<SettingsValues>('/api/site-settings')
      set({ values: data, loading: false, dirtyKeys: new Set() })
    } catch (e) {
      set({
        loading: false,
        errors: { _global: e instanceof Error ? e.message : String(e) },
      })
    }
  },

  updateSetting: (key, value) => {
    // In-memory update
    set((s) => {
      const next = { ...s.values, [key]: value }
      const dirty = new Set(s.dirtyKeys)
      dirty.add(key)
      return { values: next, dirtyKeys: dirty, savedAt: null }
    })
    // Debounce a save. If another update lands within DEBOUNCE_MS, it
    // cancels this timer and schedules a fresh one — so a burst of edits
    // to any field results in ONE PATCH after typing settles.
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => { void get().save() }, DEBOUNCE_MS)
  },

  save: async () => {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null }
    const { values, dirtyKeys } = get()
    if (dirtyKeys.size === 0) return
    set({ saving: true, errors: {} })
    try {
      const json = await requestJson<{ errors?: Array<{ key: string; reason: string }>; error?: string }>(
        '/api/admin/site-settings',
        { method: 'PATCH', body: JSON.stringify({ values }) },
      )
      const errMap: Record<string, string> = {}
      if (Array.isArray(json.errors)) for (const e of json.errors) errMap[e.key] = e.reason
      if (json.error) errMap._global = json.error
      set({
        saving: false,
        savedAt: new Date().toISOString(),
        errors: errMap,
        // If some keys failed validation, keep them dirty so the next
        // save retries them. Successful keys drop from dirty.
        dirtyKeys: new Set(Object.keys(errMap).filter((k) => k !== '_global')),
      })
    } catch (e) {
      const errPayload = (e as { payload?: { errors?: Array<{ key: string; reason: string }>; error?: string } }).payload
      const errMap: Record<string, string> = {}
      if (Array.isArray(errPayload?.errors)) for (const err of errPayload!.errors) errMap[err.key] = err.reason
      errMap._global = errPayload?.error ?? (e instanceof Error ? e.message : String(e))
      set({ saving: false, errors: errMap })
    }
  },

  reset: () => {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null }
    set({ values: {}, loading: true, saving: false, savedAt: null, errors: {}, dirtyKeys: new Set() })
  },
}))
