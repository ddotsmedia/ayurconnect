'use client'

// Top bar that appears as soon as an internal link is clicked, so a slow page
// never looks like a dead click. A client bar (not loading.tsx) keeps 404
// status codes unchanged.
import { Suspense, useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

function Bar() {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const [busy, setBusy] = useState(false)

  useEffect(() => { setBusy(false) }, [pathname, search])

  useEffect(() => {
    let timer: number | undefined
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
      const to = new URL(a.href, location.href)
      if (to.origin !== location.origin || (to.pathname === location.pathname && to.search === location.search)) return
      setBusy(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setBusy(false), 20_000)
    }
    // Capture phase: Next's <Link> calls preventDefault before bubbling ends.
    document.addEventListener('click', onClick, true)
    return () => { document.removeEventListener('click', onClick, true); window.clearTimeout(timer) }
  }, [])

  if (!busy) return null
  return (
    <div role="progressbar" aria-label="Loading page" className="fixed inset-x-0 top-0 z-[9999] h-1 bg-kerala-50 overflow-hidden">
      <div className="h-full w-1/2 bg-kerala-700 animate-pulse" />
    </div>
  )
}

export function NavProgress() {
  return <Suspense fallback={null}><Bar /></Suspense>
}
