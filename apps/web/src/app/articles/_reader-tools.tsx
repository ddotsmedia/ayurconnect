'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Bookmark, BookmarkCheck, Volume2, Square, Minus, Plus } from 'lucide-react'

// Saved articles live only in this browser — no account needed.
const KEY = 'ayur_saved_articles'
type Saved = { id: string; title: string }

function readSaved(): Saved[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Saved[] } catch { return [] }
}
function writeSaved(list: Saved[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50))) } catch { /* storage blocked */ }
}

const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-kerala-50'

export function ReaderTools({ id, title, language, children }: { id: string; title: string; language: string; children: React.ReactNode }) {
  const [saved, setSaved] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [canSpeak, setCanSpeak] = useState(false)
  const [zoom, setZoom] = useState(1)
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSaved(readSaved().some((s) => s.id === id))
    setCanSpeak('speechSynthesis' in window)
    return () => { window.speechSynthesis?.cancel() }
  }, [id])

  function toggleSave() {
    const rest = readSaved().filter((s) => s.id !== id)
    writeSaved(saved ? rest : [{ id, title }, ...rest])
    setSaved(!saved)
  }

  function listen() {
    const synth = window.speechSynthesis
    synth.cancel()
    if (speaking) { setSpeaking(false); return }
    // Browsers cut off very long speech, so read paragraph by paragraph.
    const parts = [title, ...(body.current?.innerText ?? '').split(/\n+/)].filter((t) => t.trim())
    parts.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text)
      u.lang = language === 'ml' ? 'ml-IN' : 'en-IN'
      if (i === parts.length - 1) u.onend = () => setSpeaking(false)
      synth.speak(u)
    })
    setSpeaking(true)
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={toggleSave} aria-pressed={saved}>
          {saved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />} {saved ? 'Saved' : 'Save for later'}
        </button>
        {canSpeak && (
          <button type="button" className={btn} onClick={listen}>
            {speaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />} {speaking ? 'Stop' : 'Listen'}
          </button>
        )}
        <button type="button" className={btn} onClick={() => setZoom((z) => Math.max(1, z - 0.15))} aria-label="Smaller text"><Minus className="w-3.5 h-3.5" />A</button>
        <button type="button" className={btn} onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))} aria-label="Larger text"><Plus className="w-3.5 h-3.5" />A</button>
      </div>
      {/* `zoom` scales the fixed pixel font sizes inside the article. */}
      <div ref={body} style={{ zoom }}>{children}</div>
    </>
  )
}

export function SavedArticles() {
  const [list, setList] = useState<Saved[]>([])
  useEffect(() => { setList(readSaved()) }, [])
  if (!list.length) return null
  return (
    <section className="mt-10 bg-white border border-gray-100 rounded-card p-5">
      <h2 className="font-serif text-xl text-ink mb-3">Saved for later</h2>
      <ul className="space-y-2 text-sm">
        {list.map((s) => (
          <li key={s.id} className="flex justify-between gap-3">
            <Link href={`/articles/${s.id}`} prefetch={false} className="text-kerala-700 hover:underline">{s.title}</Link>
            <button type="button" className="text-xs text-gray-500 hover:underline" onClick={() => { const next = list.filter((x) => x.id !== s.id); writeSaved(next); setList(next) }}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
