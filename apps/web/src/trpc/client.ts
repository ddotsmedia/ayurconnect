// Vanilla + React tRPC clients for the web app.
//
// - `trpcVanilla`: usable from anywhere (Zustand stores, event handlers,
//   utility functions). Not tied to a React render.
// - `trpc`: React Query bindings (useQuery/useMutation hooks) for pages
//   that want caching + suspense + optimistic updates.
//
// Type comes from the api's AppRouter export — TypeScript-only import,
// erased at build time so no runtime dep on the api package.

import { createTRPCReact } from '@trpc/react-query'
import { createTRPCProxyClient, httpBatchLink } from '@trpc/client'
import superjson from 'superjson'
import type { AppRouter } from '../../../api/src/trpc/root'

// tRPC lives behind the Next.js /api rewrite → hits Fastify at /trpc
// (rewrite in apps/web/next.config.mjs strips the /api prefix).
const url = '/api/trpc'

// Shared factory so vanilla + React clients emit identical requests.
// Note (v11): transformer lives INSIDE httpBatchLink options, not at
// the top-level client config.
const buildLinks = () => [
  httpBatchLink({
    url,
    transformer: superjson,
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        credentials: 'include',   // send Better-Auth session cookie
      }),
  }),
]

// React Query hooks — for pages that want useQuery / useMutation.
export const trpc = createTRPCReact<AppRouter>()

// Vanilla client — for Zustand stores + other non-React callers.
export const trpcVanilla = createTRPCProxyClient<AppRouter>({
  links: buildLinks(),
})

// Kept as a factory so the provider can create a client instance bound
// to the React QueryClient at mount time.
export function makeTrpcReactClient() {
  return trpc.createClient({ links: buildLinks() })
}
