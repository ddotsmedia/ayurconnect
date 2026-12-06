'use client'

// Client-side provider that wires TanStack Query + tRPC React bindings.
// Only pages that use `trpc.xxx.useQuery()` / `useMutation()` need this
// wrapper in their tree, but we mount it at the root layout so every
// route has it available with no per-page ceremony.

import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SessionProvider } from 'next-auth/react'
import { trpc, makeTrpcReactClient } from './client'

export function TRPCProvider({ children }: { children: ReactNode }) {
  // Both clients created lazily so the QueryClient isn't shared across
  // requests during SSR (each render gets its own).
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000, // 30s — admin dashboards refresh often
        refetchOnWindowFocus: false, // avoid stampede when switching tabs
        retry: 1,
      },
    },
  }))
  const [trpcClient] = useState(() => makeTrpcReactClient())

  return (
    <SessionProvider>
      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </trpc.Provider>
    </SessionProvider>
  )
}
