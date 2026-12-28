'use client'

// Small OpenStreetMap tile map (no extra dependency): pins for centres with coordinates.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { MapPin, Plus, Minus } from 'lucide-react'
import { placeOf, type Hospital } from './_listing'

const TILE = 256
const HEIGHT = 440

// Web Mercator: position as a fraction (0..1) of the world.
const fx = (lng: number) => (lng + 180) / 360
const fy = (lat: number) => {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)
}

export function HospitalMap({ hospitals }: { hospitals: Hospital[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [zoomBy, setZoomBy] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    const measure = () => setWidth(ref.current?.clientWidth ?? 0)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  // Skip missing or impossible coordinates: one bad value would zoom the map out to the whole world.
  const points = hospitals.filter((h) => h.latitude != null && h.longitude != null && Math.abs(h.latitude) <= 85 && Math.abs(h.longitude) <= 180)
  const sel = points.find((h) => h.id === picked)

  if (points.length === 0) {
    return <p className="text-center py-16 text-muted bg-white border border-gray-100 rounded-card">None of these centres has a map location yet. Use the list view and its Directions buttons.</p>
  }

  const xs = points.map((h) => fx(h.longitude!))
  const ys = points.map((h) => fy(h.latitude!))
  const spanX = Math.max(...xs) - Math.min(...xs)
  const spanY = Math.max(...ys) - Math.min(...ys)
  const fit = Math.floor(Math.log2(Math.min((width - 60) / (TILE * (spanX || 1e-9)), (HEIGHT - 80) / (TILE * (spanY || 1e-9)))))
  const zoom = Math.max(1, Math.min(17, Math.min(13, Number.isFinite(fit) ? fit : 2) + zoomBy))
  // Centre on the picked pin so zooming in goes to it.
  const cx = sel ? fx(sel.longitude!) : (Math.max(...xs) + Math.min(...xs)) / 2
  const cy = sel ? fy(sel.latitude!) : (Math.max(...ys) + Math.min(...ys)) / 2
  const world = TILE * 2 ** zoom
  const left = cx * world - width / 2
  const top = cy * world - HEIGHT / 2

  const tiles: Array<{ x: number; y: number }> = []
  for (let x = Math.floor(left / TILE); x * TILE < left + width; x++) {
    for (let y = Math.floor(top / TILE); y * TILE < top + HEIGHT; y++) {
      if (y >= 0 && y < 2 ** zoom) tiles.push({ x, y })
    }
  }

  return (
    <div>
      <div ref={ref} className="relative overflow-hidden rounded-card border border-gray-200 bg-gray-100" style={{ height: HEIGHT }}>
        {width > 0 && tiles.map(({ x, y }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${zoom}-${x}-${y}`} alt="" width={TILE} height={TILE}
            src={`https://tile.openstreetmap.org/${zoom}/${((x % 2 ** zoom) + 2 ** zoom) % 2 ** zoom}/${y}.png`}
            className="absolute max-w-none" style={{ left: x * TILE - left, top: y * TILE - top }} />
        ))}
        {width > 0 && points.map((h) => (
          <button key={h.id} type="button" title={h.name} aria-label={h.name} onClick={() => setPicked(h.id)}
            className="absolute -translate-x-1/2 -translate-y-full"
            style={{ left: fx(h.longitude!) * world - left, top: fy(h.latitude!) * world - top }}>
            <MapPin className={`w-8 h-8 drop-shadow ${picked === h.id ? 'fill-amber-400 text-amber-700' : 'fill-kerala-700 text-white'}`} />
          </button>
        ))}
        <div className="absolute right-3 top-3 flex flex-col gap-1">
          <button type="button" aria-label="Zoom in" onClick={() => setZoomBy((z) => z + 1)} className="p-2 bg-white rounded shadow"><Plus className="w-4 h-4" /></button>
          <button type="button" aria-label="Zoom out" onClick={() => setZoomBy((z) => z - 1)} className="p-2 bg-white rounded shadow"><Minus className="w-4 h-4" /></button>
        </div>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="absolute right-0 bottom-0 bg-white/80 text-[10px] px-1.5">© OpenStreetMap contributors</a>
      </div>
      <p className="mt-2 text-sm text-muted">{points.length} of {hospitals.length} centres have a map location.</p>
      {sel && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-100 rounded-card p-4">
          <div><p className="font-semibold text-ink">{sel.name}</p><p className="text-sm text-muted">{placeOf(sel)}</p></div>
          <Link href={`/hospitals/${sel.id}`} className="px-4 py-2 rounded bg-kerala-700 text-white text-sm font-semibold">View profile</Link>
        </div>
      )}
    </div>
  )
}
