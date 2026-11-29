'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Trash2, Upload, UserRound } from 'lucide-react'
import { compressImage } from '../lib/image-compress'

type Props = {
  /** The compressed photo waiting to be uploaded (uploaded after the account exists). */
  value: File | null
  onChange: (file: File | null) => void
  label?: string
  hint?: string
}

/**
 * Profile-photo picker for sign-up forms. The photo is resized + compressed in
 * the browser and held locally; the form uploads it right after sign-up, once a
 * session exists (/api/uploads/avatar requires one).
 */
export function AvatarPicker({ value, onChange, label = 'Profile photo (optional)', hint = 'Any JPG, PNG or WebP. We resize and optimise it automatically.' }: Props) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!value) { setPreview(null); return }
    const url = URL.createObjectURL(value)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [value])

  async function pick(file: File) {
    setErr(null)
    setBusy(true)
    try {
      // 1024px is plenty for the 512×512 server crop, with headroom for face-aware cropping.
      onChange(await compressImage(file, { maxSide: 1024, quality: 0.9 }))
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div>
      <span className="block text-xs font-medium text-gray-700 mb-1.5">{label}</span>
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-full bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
          {preview
            ? // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Profile preview" className="w-full h-full object-cover" />
            : <UserRound className="w-8 h-8 text-gray-400" />}
        </div>
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 rounded-md hover:bg-gray-50 disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {value ? 'Change' : 'Add photo'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange(null)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-red-200 text-red-600 rounded-md hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" /> Remove
              </button>
            )}
          </div>
          <p className="text-xs text-gray-500">{hint}</p>
          {err && <p className="text-xs text-red-600">{err}</p>}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f) }}
      />
    </div>
  )
}
