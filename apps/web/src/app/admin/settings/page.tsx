'use client'

// Phase 2 (2026-08-03): RHF + Zod validation on top of the Phase 1B store.
// Split of responsibilities:
//   - useSettingsStore holds values + persists to the API (debounced save
//     triggered by updateSetting) and reflects per-key server errors.
//   - react-hook-form runs Zod validation on blur to surface client-side
//     errors immediately (before the debounced save round-trips). RHF's
//     `values` prop keeps the form's internal state synced from the
//     store so the two never diverge.

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Save, Facebook, Instagram, Youtube, Linkedin, MessageCircle, Send, Mail, Phone, MapPin, Sparkles } from 'lucide-react'
import { useSettingsStore } from '../../../stores'
import { settingsSchema, type SettingsInput } from '../../../schemas/forms'
import { TextField } from '../../../components/form-fields'

type SettingDef = {
  key: string
  label: string
  placeholder: string
  icon?: typeof Facebook
}

const GROUPS: Array<{ title: string; description: string; settings: SettingDef[] }> = [
  {
    title: 'Social media links',
    description: 'These appear in the site footer. Leave blank to hide a platform.',
    settings: [
      { key: 'social.facebook',  label: 'Facebook',  placeholder: 'https://www.facebook.com/ayurconnect',  icon: Facebook  },
      { key: 'social.instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/ayurconnect', icon: Instagram },
      { key: 'social.youtube',   label: 'YouTube',   placeholder: 'https://www.youtube.com/@ayurconnect',  icon: Youtube   },
      { key: 'social.linkedin',  label: 'LinkedIn',  placeholder: 'https://www.linkedin.com/company/ayurconnect', icon: Linkedin },
      { key: 'social.twitter',   label: 'Twitter / X', placeholder: 'https://twitter.com/ayurconnect' },
      { key: 'social.whatsapp',  label: 'WhatsApp',  placeholder: 'https://wa.me/919447000000', icon: MessageCircle },
      { key: 'social.telegram',  label: 'Telegram',  placeholder: 'https://t.me/ayurconnect',   icon: Send },
    ],
  },
  {
    title: 'Contact details',
    description: 'Public contact info — appears in the footer and Contact pages.',
    settings: [
      { key: 'contact.email',   label: 'Email',   placeholder: 'hello@ayurconnect.com',     icon: Mail   },
      { key: 'contact.phone',   label: 'Phone',   placeholder: '+91-94470-00000',           icon: Phone  },
      { key: 'contact.address', label: 'Address', placeholder: 'Kochi, Kerala, India',      icon: MapPin },
    ],
  },
  {
    title: 'Brand text',
    description: 'Tagline and copyright shown around the site.',
    settings: [
      { key: 'brand.tagline',   label: 'Tagline',   placeholder: "Kerala's #1 Ayurveda Platform" },
      { key: 'brand.copyright', label: 'Copyright (optional)', placeholder: '© AyurConnect — leave blank to use default' },
    ],
  },
]

export default function AdminSettingsPage() {
  const values         = useSettingsStore((s) => s.values)
  const loading        = useSettingsStore((s) => s.loading)
  const saving         = useSettingsStore((s) => s.saving)
  const savedAt        = useSettingsStore((s) => s.savedAt)
  const serverErrors   = useSettingsStore((s) => s.errors)
  const fetchSettings  = useSettingsStore((s) => s.fetch)
  const updateSetting  = useSettingsStore((s) => s.updateSetting)
  const save           = useSettingsStore((s) => s.save)

  const { register, formState, trigger } = useForm<SettingsInput>({
    resolver: zodResolver(settingsSchema),
    mode: 'onBlur',   // validate on blur — matches "debounced onBlur save" spec
    values: values as SettingsInput,   // sync from store on every fetch
    resetOptions: { keepDirtyValues: true },
  })

  useEffect(() => { fetchSettings() }, [fetchSettings])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const ok = await trigger()
    if (!ok) return
    await save()   // flush pending debounce + PATCH now
  }

  if (loading) return <p className="text-gray-500">Loading…</p>

  // Merge client-side (RHF/Zod) + server-side (store) errors per key.
  // Client wins because it's fresher; server error surfaces if client OK.
  function errorFor(key: string): string | undefined {
    const rhf = formState.errors[key as keyof SettingsInput]?.message
    return (rhf as string | undefined) ?? serverErrors[key]
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8 max-w-2xl">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Site settings</h1>
        <p className="text-sm text-gray-500 mt-1">Edit publicly visible site config — social media links, contact info, brand text. Validates on blur; auto-saves 0.8s after you stop typing.</p>
      </header>

      {serverErrors._global && (
        <div className="p-3 rounded bg-red-50 border border-red-200 text-sm text-red-800">{serverErrors._global}</div>
      )}

      {GROUPS.map((g) => (
        <section key={g.title} className="bg-white rounded-md border border-gray-100 shadow-sm p-5">
          <h2 className="font-semibold text-gray-900">{g.title}</h2>
          <p className="text-xs text-gray-500 mt-0.5 mb-4">{g.description}</p>
          <div className="space-y-3">
            {g.settings.map((s) => {
              const Icon = s.icon
              const rhf = register(s.key as keyof SettingsInput, {
                // Sync to store on every change; store's debounce coalesces
                // rapid edits into one PATCH. Blur validation runs
                // separately via mode:'onBlur'.
                onChange: (e) => updateSetting(s.key, e.target.value),
              })
              return (
                <TextField
                  key={s.key}
                  label={s.label}
                  placeholder={s.placeholder}
                  error={errorFor(s.key)}
                  icon={Icon ? <Icon className="w-3.5 h-3.5 text-gray-500" /> : undefined}
                  defaultValue={values[s.key] ?? ''}
                  {...rhf}
                />
              )
            })}
          </div>
        </section>
      ))}

      <div className="flex items-center justify-end gap-3 sticky bottom-0 bg-cream/80 backdrop-blur py-3 flex-wrap">
        {savedAt && !saving && (
          <span className="text-xs text-green-700 inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Saved at {new Date(savedAt).toLocaleTimeString()} — changes are live within a minute (cache TTL).
          </span>
        )}
        {saving && (
          <span className="text-xs text-gray-500 inline-flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" /> Saving…
          </span>
        )}
        <button
          type="submit"
          disabled={saving || formState.isSubmitting}
          className="inline-flex items-center gap-1.5 px-5 py-2 bg-kerala-700 text-white rounded-md font-semibold hover:bg-kerala-800 disabled:opacity-50 text-sm"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save now
        </button>
      </div>
    </form>
  )
}
