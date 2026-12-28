'use client'

import { useState } from 'react'
import { Upload, Loader2, X, Star } from 'lucide-react'
import { uploadImage } from '../lib/image-compress'

const MAX_PHOTOS = 10

/** Multi-photo upload for clinics and hospitals. The first photo is the cover. */
export function PhotoGalleryUpload({ photos, onChange }: { photos: string[]; onChange: (photos: string[]) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function add(files: File[]) {
    setErr(null)
    setBusy(true)
    let next = photos
    try {
      for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
        next = [...next, await uploadImage(file, 2048)]
        onChange(next)
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const full = photos.length >= MAX_PHOTOS
  return (
    <div>
      <label className={`inline-flex items-center gap-2 px-3 py-2 rounded text-sm text-white bg-kerala-700 ${busy || full ? 'opacity-50' : 'cursor-pointer hover:bg-kerala-800'}`}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {busy ? 'Uploading…' : 'Upload photos'}
        <input type="file" accept="image/*" multiple className="sr-only" disabled={busy || full}
          onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; void add(f) }} />
      </label>
      <p className="mt-1 text-xs text-gray-500">Up to {MAX_PHOTOS}. Resized and optimised automatically. The first photo is the cover.</p>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
      {photos.length > 0 && (
        <div className="mt-2 grid grid-cols-2 md:grid-cols-3 gap-2">
          {photos.map((p, i) => (
            <div key={p + i} className="relative border border-gray-100 rounded overflow-hidden bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="w-full h-32 object-cover" />
              <div className="absolute top-1 right-1 flex gap-1">
                {i > 0 && (
                  <button type="button" aria-label="Make cover photo" title="Make cover photo" disabled={busy}
                    onClick={() => onChange([p, ...photos.filter((_, j) => j !== i)])} className="bg-white/90 p-1 rounded"><Star className="w-3 h-3" /></button>
                )}
                <button type="button" aria-label="Remove photo" disabled={busy}
                  onClick={() => onChange(photos.filter((_, j) => j !== i))} className="bg-red-600 text-white p-1 rounded"><X className="w-3 h-3" /></button>
              </div>
              {i === 0 && <span className="absolute bottom-1 left-1 bg-white/90 px-1.5 rounded text-[10px] font-semibold">Cover</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
