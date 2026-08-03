'use client'

// Refactored 2026-08-03 (Phase 1B Zustand): 5 useState → useSettingsStore.
// updateSetting debounces auto-save so typing in a field batches into a
// single PATCH after 800ms of no edits. Manual "Save" button still
// exposed (calls save() which flushes any pending debounce immediately).

import { useEffect } from 'react'
import { Loader2, Save, Facebook, Instagram, Youtube, Linkedin, MessageCircle, Send, Mail, Phone, MapPin, Sparkles } from 'lucide-react'
import { useSettingsStore } from '../../../stores'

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

const ALL_KEYS = GROUPS.flatMap((g) => g.settings).map((s) => s.key)

export default function AdminSettingsPage() {
  // All state from the store — no local useState.
  const values         = useSettingsStore((s) => s.values)
  const loading        = useSettingsStore((s) => s.loading)
  const saving         = useSettingsStore((s) => s.saving)
  const savedAt        = useSettingsStore((s) => s.savedAt)
  const errors         = useSettingsStore((s) => s.errors)
  const fetchSettings  = useSettingsStore((s) => s.fetch)
  const updateSetting  = useSettingsStore((s) => s.updateSetting)
  const save           = useSettingsStore((s) => s.save)

  useEffect(() => { fetchSettings() }, [fetchSettings])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    await save()   // flush any pending debounce + PATCH now
  }

  if (loading) return <p className="text-gray-500">Loading…</p>

  return (
    <form onSubmit={onSubmit} className="space-y-8 max-w-2xl">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Site settings</h1>
        <p className="text-sm text-gray-500 mt-1">Edit publicly visible site config — social media links, contact info, brand text. Auto-saves 0.8s after you stop typing.</p>
      </header>

      {errors._global && (
        <div className="p-3 rounded bg-red-50 border border-red-200 text-sm text-red-800">{errors._global}</div>
      )}

      {GROUPS.map((g) => (
        <section key={g.title} className="bg-white rounded-md border border-gray-100 shadow-sm p-5">
          <h2 className="font-semibold text-gray-900">{g.title}</h2>
          <p className="text-xs text-gray-500 mt-0.5 mb-4">{g.description}</p>
          <div className="space-y-3">
            {g.settings.map((s) => {
              const Icon = s.icon
              return (
                <label key={s.key} className="block">
                  <span className="block text-xs font-medium text-gray-700 mb-1.5 flex items-center gap-1.5">
                    {Icon ? <Icon className="w-3.5 h-3.5 text-gray-500" /> : null}
                    {s.label}
                  </span>
                  <input
                    type="text"
                    value={values[s.key] ?? ''}
                    onChange={(e) => updateSetting(s.key, e.target.value)}
                    placeholder={s.placeholder}
                    className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 ${
                      errors[s.key] ? 'border-red-400 focus:ring-red-500' : 'border-gray-200 focus:ring-green-700'
                    }`}
                  />
                  {errors[s.key] && <p className="text-[11px] text-red-600 mt-1">{errors[s.key]}</p>}
                </label>
              )
            })}
          </div>
        </section>
      ))}

      <div className="flex items-center justify-end gap-3 sticky bottom-0 bg-cream/80 backdrop-blur py-3">
        {savedAt && <span className="text-xs text-green-700 inline-flex items-center gap-1"><Sparkles className="w-3 h-3" /> Saved at {new Date(savedAt).toLocaleTimeString()} — changes are live within a minute (cache TTL).</span>}
        {saving && <span className="text-xs text-gray-500 inline-flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Saving…</span>}
        <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2 bg-kerala-700 text-white rounded-md font-semibold hover:bg-kerala-800 disabled:opacity-50 text-sm">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save now
        </button>
      </div>
    </form>
  )
}
