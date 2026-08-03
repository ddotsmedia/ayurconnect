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
import { trpcVanilla } from '../trpc/client'

export type SettingsValues = Record<string, string>

const DEBOUNCE_MS = 800

type SettingsState = {
  values:      SettingsValues
  loading:     boolean
  saving:      boolean
  savedAt:     string | null   // ISO time string for UI display
  errors:      Record<string, string>   // per-key + `_global`
  dirtyKeys:   Set<string>     // keys changed since last successful save

  fetch:            () => Promise<void>
  updateSetting:    (key: string, value: string) => void
  save:             () => Promise<void>
  importCsvSettings: (rows: Array<Record<string, string>>) => Promise<{ imported: number; skipped: number }>
  reset:            () => void
}

// Debounce timer lives at module scope so multiple updateSetting calls
// coalesce. Using globalThis for testability + no memory leak on HMR.
let saveTimer: ReturnType<typeof setTimeout> | null = null

export const useSettingsStore = create<SettingsState>((set, get) => ({
  values:    {},
  loading:   true,
  saving:    false,
  savedAt:   null,
  errors:    {},
  dirtyKeys: new Set<string>(),

  fetch: async () => {
    // Migrated to tRPC (Phase 3). admin.settings.get is admin-only —
    // previously the fetch hit the public /site-settings read endpoint,
    // but the admin page always runs behind auth so this is fine.
    set({ loading: true, errors: {} })
    try {
      const data = await trpcVanilla.admin.settings.get.query()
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
    // to any field results in ONE call after typing settles.
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => { void get().save() }, DEBOUNCE_MS)
  },

  save: async () => {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null }
    const { values, dirtyKeys } = get()
    if (dirtyKeys.size === 0) return
    set({ saving: true, errors: {} })
    try {
      // Only send dirty keys — server upserts one row per key.
      const dirty: Record<string, string> = {}
      for (const k of dirtyKeys) dirty[k] = values[k] ?? ''
      await trpcVanilla.admin.settings.updateMany.mutate({ values: dirty })
      set({
        saving: false,
        savedAt: new Date().toISOString(),
        errors: {},
        dirtyKeys: new Set(),
      })
    } catch (e) {
      // tRPC surfaces server errors as thrown TRPCClientError. No per-key
      // validation breakdown in the current procedure — the whole batch
      // succeeds or fails. Keep dirty keys so the next save retries.
      set({
        saving: false,
        errors: { _global: e instanceof Error ? e.message : String(e) },
      })
    }
  },

  // Bulk-import settings from a parsed CSV (e.g. FileUploader → uploadCsv).
  // Rows are expected to have `key` + `value` columns; extra columns are
  // ignored. Skips rows with a missing/empty key. Persists via the same
  // settings.updateMany mutation the debounced save uses.
  importCsvSettings: async (rows) => {
    const updates: Record<string, string> = {}
    let skipped = 0
    for (const row of rows) {
      const key   = String(row.key ?? '').trim()
      const value = String(row.value ?? '')
      if (!key) { skipped++; continue }
      updates[key] = value
    }
    const imported = Object.keys(updates).length
    if (imported === 0) {
      set({ errors: { _global: 'CSV had no rows with a valid `key` column.' } })
      return { imported: 0, skipped }
    }
    // Cancel any pending debounced save — we're superseding with an
    // explicit batch write.
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null }
    set({ saving: true, errors: {} })
    try {
      await trpcVanilla.admin.settings.updateMany.mutate({ values: updates })
      set((s) => ({
        values:    { ...s.values, ...updates },
        saving:    false,
        savedAt:   new Date().toISOString(),
        dirtyKeys: new Set(),
        errors:    {},
      }))
      return { imported, skipped }
    } catch (e) {
      set({
        saving: false,
        errors: { _global: e instanceof Error ? e.message : String(e) },
      })
      throw e
    }
  },

  reset: () => {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null }
    set({ values: {}, loading: true, saving: false, savedAt: null, errors: {}, dirtyKeys: new Set() })
  },
}))
