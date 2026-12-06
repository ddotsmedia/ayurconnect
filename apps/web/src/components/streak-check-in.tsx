'use client'
import { useEffect } from 'react'
import { useSession } from '../lib/auth-client'

const KEY = 'streak-checkin-done'

export function StreakCheckIn() {
  const { data } = useSession()
  const enabled = !!data?.user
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
