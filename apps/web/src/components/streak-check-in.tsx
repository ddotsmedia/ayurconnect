'use client'

// Fires a streak check-in POST once per browser session when the user is
// authenticated. Uses useSession() directly so the root layout no longer
// needs to call getServerSession() just to pass the enabled prop.

import { useEffect } from 'react'
import { useSession } from 'next-auth/react'

const KEY = 'streak-checkin-done'

export function StreakCheckIn() {
  const { data: session } = useSession()
  const enabled = !!session?.user

  useEffect(() => {
    if (!enabled) return
    try {
      if (window.sessionStorage.getItem(KEY) === '1') return
      void fetch('/api/streak/checkin', { method: 'POST', credentials: 'include' })
        .then(() => { try { window.sessionStorage.setItem(KEY, '1') } catch {} })
        .catch(() => {})
    } catch {}
  }, [enabled])

  return null
}
