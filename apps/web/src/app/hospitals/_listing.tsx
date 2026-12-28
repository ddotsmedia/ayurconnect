'use client'

import { useEffect, useState } from 'react'
import Link from '../../components/quiet-link'
import { ShieldCheck, MapPin, Phone, Star, MessageCircle, Navigation, Heart, LayoutGrid, Map as MapIcon, Check, ArrowRight } from 'lucide-react'
import { HospitalMap } from './_map'

export type Hospital = {
  id: string
  name: string
  type: string
  country: string | null
  state: string | null
  district: string
  ccimVerified: boolean
  ayushCertified: boolean
  panchakarma: boolean
  nabh: boolean
  profile: string | null
  contact: string | null
  whatsapp?: string | null
  address: string | null
  establishedYear: number | null
  services: string[]
  treatments?: string[]
  photos?: string[]
  latitude?: number | null
  longitude?: number | null
  createdAt?: string
  reviews?: Array<{ rating: number }>
}

const TYPE_LABEL: Record<string, string> = {
  hospital: 'Hospital',
  clinic: 'Clinic',
  panchakarma: 'Panchakarma centre',
  pharmacy: 'Pharmacy',
  wellness: 'Wellness resort',
}

const COVER: Record<string, string> = {
  hospital: 'from-kerala-700 to-kerala-800',
  clinic: 'from-teal-600 to-kerala-800',
  panchakarma: 'from-emerald-600 to-amber-700',
  pharmacy: 'from-lime-700 to-emerald-900',
  wellness: 'from-amber-600 to-kerala-800',
}

const SAVED_KEY = 'ac:saved-hospitals'

export function placeOf(h: Hospital) {
  return [h.district, h.state !== h.district ? h.state : null, h.country && h.country !== 'IN' ? h.country : null]
    .filter(Boolean).join(', ')
}

export function HospitalListing({ hospitals }: { hospitals: Hospital[] }) {
  const [view, setView] = useState<'list' | 'map'>('list')
  const [saved, setSaved] = useState<string[]>([])
  const [savedOnly, setSavedOnly] = useState(false)
  const [compare, setCompare] = useState<string[]>([])

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]')
      if (Array.isArray(v)) setSaved(v)
    } catch { /* storage unavailable */ }
  }, [])

  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]
    setSaved(next)
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
  }

  function toggleCompare(id: string) {
    setCompare((c) => c.includes(id) ? c.filter((x) => x !== id) : c.length < 3 ? [...c, id] : c)
  }

  const shown = savedOnly ? hospitals.filter((h) => saved.includes(h.id)) : hospitals
  const tab = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full border ${active ? 'bg-kerala-700 text-white border-kerala-700' : 'bg-white text-gray-700 border-gray-200 hover:border-kerala-200'}`

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-5">
        <button type="button" className={tab(view === 'list')} onClick={() => setView('list')}><LayoutGrid className="w-4 h-4" /> List</button>
        <button type="button" className={tab(view === 'map')} onClick={() => setView('map')}><MapIcon className="w-4 h-4" /> Map</button>
        <button type="button" aria-pressed={savedOnly} className={tab(savedOnly)} onClick={() => setSavedOnly((v) => !v)}>
          <Heart className="w-4 h-4" /> Saved ({hospitals.filter((h) => saved.includes(h.id)).length})
        </button>
      </div>

      {view === 'map' ? (
        <HospitalMap hospitals={shown} />
      ) : shown.length === 0 ? (
        <p className="text-center py-16 text-muted bg-white border border-gray-100 rounded-card">No saved centres in these results.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {shown.map((h) => (
            <Card key={h.id} h={h}
              saved={saved.includes(h.id)} onSave={() => toggleSaved(h.id)}
              comparing={compare.includes(h.id)} compareFull={compare.length >= 3} onCompare={() => toggleCompare(h.id)} />
          ))}
        </div>
      )}

      {compare.length > 0 && (
        <div className="sticky bottom-3 z-30 mt-5 flex flex-wrap items-center justify-between gap-3 bg-white border border-kerala-200 shadow-cardLg rounded-card px-4 py-3">
          <span className="text-sm text-ink"><strong>{compare.length}</strong> of 3 selected</span>
          <div className="flex items-center gap-3">
            <button type="button" className="text-sm text-gray-600" onClick={() => setCompare([])}>Clear</button>
            {compare.length > 1 ? (
              <Link href={`/hospitals/compare?ids=${compare.join(',')}`} className="px-4 py-2 rounded bg-kerala-700 text-white text-sm font-semibold">Compare now</Link>
            ) : (
              <span className="text-sm text-muted">Pick one more to compare</span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Card({ h, saved, onSave, comparing, compareFull, onCompare }: {
  h: Hospital; saved: boolean; onSave: () => void; comparing: boolean; compareFull: boolean; onCompare: () => void
}) {
  const [photoFailed, setPhotoFailed] = useState(false)
  const ratings = h.reviews?.map((r) => r.rating) ?? []
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : null
  const photo = photoFailed ? undefined : h.photos?.[0]
  const chips = [...new Set([...(h.treatments ?? []), ...(h.services ?? [])])]
  const wa = h.whatsapp?.replace(/\D/g, '')
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([h.name, h.address || placeOf(h)].join(', '))}`
  const action = 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded border border-gray-200 text-xs font-medium text-gray-700 hover:border-kerala-400 hover:text-kerala-700'

  return (
    <article className="flex flex-col bg-white rounded-card border border-gray-100 shadow-card hover:shadow-cardLg hover:-translate-y-0.5 transition-all overflow-hidden">
      <div className={`relative h-36 bg-gradient-to-br ${COVER[h.type] ?? COVER.hospital}`}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" loading="lazy" onError={() => setPhotoFailed(true)} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-serif text-6xl text-white/30">{h.name.trim().charAt(0).toUpperCase()}</span>
        )}
        <span className="absolute left-3 bottom-3 px-2.5 py-1 rounded-full bg-white/90 text-[11px] font-semibold text-kerala-800">{TYPE_LABEL[h.type] ?? h.type}</span>
        <button type="button" onClick={onSave} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save'}
          className="absolute right-3 top-3 p-2 rounded-full bg-white/90 text-kerala-800">
          <Heart className={`w-4 h-4 ${saved ? 'fill-red-500 text-red-500' : ''}`} />
        </button>
        {avg && (
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/90 text-xs font-semibold text-ink">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {avg} ({ratings.length})
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-5">
        <h3 className="font-serif font-semibold text-lg text-ink leading-snug line-clamp-2">
          <Link href={`/hospitals/${h.id}`} className="hover:text-kerala-700">{h.name}</Link>
        </h3>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
          <MapPin className="w-4 h-4 mt-0.5 shrink-0" /> <span>{placeOf(h)}{h.establishedYear ? ` · est. ${h.establishedYear}` : ''}</span>
        </p>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {h.ccimVerified && <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-kerala-50 text-kerala-800 rounded-full border border-kerala-200"><ShieldCheck className="w-3 h-3" /> CCIM verified</span>}
          {h.ayushCertified && <span className="px-2 py-0.5 text-[11px] bg-amber-50 text-amber-800 rounded-full border border-amber-200">AYUSH certified</span>}
          {h.panchakarma && <span className="px-2 py-0.5 text-[11px] bg-emerald-50 text-emerald-800 rounded-full border border-emerald-200">Panchakarma</span>}
          {h.nabh && <span className="px-2 py-0.5 text-[11px] bg-blue-50 text-blue-800 rounded-full border border-blue-200">NABH accredited</span>}
        </div>

        {h.profile && <p className="mt-3 text-sm text-gray-700 line-clamp-2">{h.profile}</p>}

        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {chips.slice(0, 4).map((c) => <span key={c} className="px-2 py-0.5 text-[11px] bg-gray-100 text-gray-600 rounded">{c}</span>)}
            {chips.length > 4 && <span className="text-[11px] text-gray-400">+{chips.length - 4} more</span>}
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
            {h.contact && <a href={`tel:${h.contact.replace(/[^\d+]/g, '')}`} className={action}><Phone className="w-3.5 h-3.5" /> Call</a>}
            {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={action}><MessageCircle className="w-3.5 h-3.5" /> WhatsApp</a>}
            <a href={directions} target="_blank" rel="noopener noreferrer" className={action}><Navigation className="w-3.5 h-3.5" /> Directions</a>
            <button type="button" onClick={onCompare} disabled={!comparing && compareFull} aria-pressed={comparing}
              className={`${action} disabled:opacity-40 ${comparing ? 'bg-kerala-50 border-kerala-400' : ''}`}>
              {comparing && <Check className="w-3.5 h-3.5" />} Compare
            </button>
          </div>
          <Link href={`/hospitals/${h.id}`} className="mt-3 flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded bg-kerala-700 hover:bg-kerala-800 text-white text-sm font-semibold">
            View profile <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </article>
  )
}
