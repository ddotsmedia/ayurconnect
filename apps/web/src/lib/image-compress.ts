// Client-side image resize + compression before upload.
// Phone photos are often 3–12 MB; the API caps uploads at 5 MB. Resizing in the
// browser means any photo works, uploads are fast on mobile data, and the server
// (sharp) still does the final re-encode + EXIF strip.

export type CompressOptions = {
  /** Longest side in px after resize (never enlarges). */
  maxSide?: number
  /** 0–1 encoder quality. 0.9 keeps photos visually lossless. */
  quality?: number
}

/** Largest original we try to decode in the browser (protects low-memory phones). */
export const MAX_INPUT_BYTES = 30 * 1024 * 1024

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * Resize + re-encode an image file. Returns WebP (JPEG where the browser can't
 * encode WebP). GIFs are returned untouched so animation survives.
 * Throws a user-readable Error if the file can't be decoded.
 */
export async function compressImage(file: File, opts: CompressOptions = {}): Promise<File> {
  const { maxSide = 1600, quality = 0.9 } = opts
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (JPG, PNG or WebP).')
  if (file.size > MAX_INPUT_BYTES) throw new Error(`Image is too large (${(file.size / 1e6).toFixed(0)} MB). Please choose one under 30 MB.`)
  if (file.type === 'image/gif') return file

  let bitmap: ImageBitmap
  try {
    // 'from-image' applies EXIF rotation so portrait phone photos stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This image format is not supported here. Please use JPG, PNG or WebP.')
  }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) { bitmap.close(); return file }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()

  let blob = await canvasToBlob(canvas, 'image/webp', quality)
  let type = 'image/webp'
  if (!blob || blob.type !== 'image/webp') {   // e.g. older Safari can't encode WebP
    blob = await canvasToBlob(canvas, 'image/jpeg', quality)
    type = 'image/jpeg'
  }
  if (!blob) return file
  // Already-small originals can grow when re-encoded; keep whichever is smaller.
  if (scale === 1 && blob.size >= file.size && /^image\/(jpeg|png|webp)$/.test(file.type)) return file

  const base = file.name.replace(/\.[^.]+$/, '') || 'image'
  return new File([blob], `${base}.${type === 'image/webp' ? 'webp' : 'jpg'}`, { type })
}

/** Upload a (compressed) avatar for the signed-in user. Returns the public URL. */
export async function uploadAvatar(file: File): Promise<string> {
  const fd = new FormData()
  fd.append('file', file)
  const res = await fetch('/api/uploads/avatar', { method: 'POST', credentials: 'include', body: fd })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || !j.url) throw new Error(j.error ?? `Photo upload failed (HTTP ${res.status})`)
  return j.url as string
}

/** Resize in the browser, upload, and return the optimised WebP URL. */
export async function uploadImage(file: File, maxSide: number, bucket = 'profile'): Promise<string> {
  const ready = await compressImage(file, { maxSide, quality: 0.92 })
  const fd = new FormData()
  fd.append('file', ready)
  const res = await fetch(`/api/uploads?bucket=${bucket}`, { method: 'POST', credentials: 'include', body: fd })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(j.error ?? `Upload failed (HTTP ${res.status})`)
  // WebP is the smaller file at the same visual quality and keeps transparency.
  const url = (bucket === 'prescriptions' ? j.url : j.webpUrl ?? j.url) as string | undefined
  if (!url) throw new Error('upload returned no url')
  return url
}
