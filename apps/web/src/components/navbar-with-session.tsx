'use client'

// Thin wrapper that feeds the Navbar with the client-side next-auth session.
// Using useSession() here (instead of getServerSession() in the root layout)
// means the layout is no longer blocked waiting for an auth roundtrip on
// every request — pages load immediately and the navbar hydrates the user
// avatar once the session resolves on the client.

import { useSession } from 'next-auth/react'
import { Navbar } from '@ayurconnect/ui'
import type { NavbarSession } from '@ayurconnect/ui'

export function NavbarWithSession() {
  const { data } = useSession()

  const session: NavbarSession = data?.user
    ? {
        user: {
          id: (data.user as any).id as string,
          email: data.user.email!,
          name: data.user.name ?? null,
          role: (data.user as any).role as string,
          image: data.user.image ?? null,
        },
      }
    : null

  return <Navbar session={session} />
}
