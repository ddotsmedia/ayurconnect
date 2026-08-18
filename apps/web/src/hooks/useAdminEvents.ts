'use client'

import { useEffect, useRef, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'
import { useSession } from '../lib/auth-client'

// Realtime admin event scaffold. Connects to the /admin Socket.io namespace
// on the API (apps/api/src/socket.ts). The namespace is role-gated
// server-side: non-ADMIN sockets are rejected in the io.use middleware.
//
// No emitters exist yet (Phase 3 in the task prompt was explicitly skipped).
// This hook provides the SUBSCRIPTION surface so components can register
// listeners early; when the moderation mutations start emitting
// approval:new / approval:updated, the wiring is already in place.
//
// Usage:
//   const { onApprovalNew, onApprovalUpdated, connected } = useAdminEvents()
//   useEffect(() => {
//     const off = onApprovalNew(({ id, resource }) => refetch())
//     return off
//   }, [onApprovalNew])

// Event payload shapes — match the tRPC verifyRouter's discriminated
// {resource: 'doctor' | 'hospital'} return type from
// apps/api/src/trpc/routers/admin.ts. Formulations are excluded because
// AyurvedaFormulation has no moderation state on the model.
export type ApprovalResource = 'doctor' | 'hospital'
export type ApprovalNewPayload = {
  id:        string
  resource:  ApprovalResource
  name:      string
  createdAt: string
}
export type ApprovalUpdatedPayload = {
  id:       string
  resource: ApprovalResource
  status:   'approved' | 'rejected' | 'pending' | 'needs-info' | 'flagged'
  updatedAt: string
}

type UseAdminEventsReturn = {
  connected: boolean
  onApprovalNew:     (cb: (data: ApprovalNewPayload)     => void) => () => void
  onApprovalUpdated: (cb: (data: ApprovalUpdatedPayload) => void) => () => void
}

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4101'
// Client-side feature flag. Set NEXT_PUBLIC_SOCKET_IO_ENABLED=false to
// disable connection attempts entirely — hook becomes a no-op returning
// stable no-op subscribers so consumers don't crash.
const ENABLED = process.env.NEXT_PUBLIC_SOCKET_IO_ENABLED !== 'false'

// Module-level noop subscriber for the disabled/unauth path. Stable ref so
// the useCallback deps below don't churn.
const noopSubscribe = () => () => { /* no-op */ }

export function useAdminEvents(): UseAdminEventsReturn {
  const { data: session } = useSession()
  const socketRef = useRef<Socket | null>(null)
  const isAdmin   = session?.user?.role === 'ADMIN'
  const active    = ENABLED && isAdmin

  useEffect(() => {
    if (!active) return

    // Connect to /admin namespace. `withCredentials: true` sends the Better
    // Auth session cookie; the server's io.use middleware reads it to
    // validate role. Rejected sockets emit a connect_error, which we log
    // but don't throw — the hook stays quiet and consumers see connected=false.
    const socket = io(`${SOCKET_URL}/admin`, {
      withCredentials: true,
      reconnection:    true,
      reconnectionDelay:    1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
      transports: ['websocket', 'polling'],
    })
    socketRef.current = socket

    socket.on('connect_error', (err) => {
      // eslint-disable-next-line no-console
      console.warn('[admin socket] connect_error', err.message)
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [active])

  const onApprovalNew = useCallback((cb: (data: ApprovalNewPayload) => void): (() => void) => {
    if (!active) return noopSubscribe()
    const s = socketRef.current
    if (!s) return noopSubscribe()
    s.on('approval:new', cb)
    return () => { s.off('approval:new', cb) }
  }, [active])

  const onApprovalUpdated = useCallback((cb: (data: ApprovalUpdatedPayload) => void): (() => void) => {
    if (!active) return noopSubscribe()
    const s = socketRef.current
    if (!s) return noopSubscribe()
    s.on('approval:updated', cb)
    return () => { s.off('approval:updated', cb) }
  }, [active])

  return {
    connected: !!socketRef.current?.connected,
    onApprovalNew,
    onApprovalUpdated,
  }
}
