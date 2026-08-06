import { createAuthClient } from 'better-auth/react'
import { inferAdditionalFields } from 'better-auth/client/plugins'

// `role` is an additionalField on the server-side user config (see
// apps/api/src/auth.ts). Without inferAdditionalFields the client-side
// User type omits it, forcing `(result as any)?.user?.role` casts at
// every call site. `input: false` keeps it OFF the signUp.email() args
// so registration still works with just { email, password, name }.
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
  plugins: [
    inferAdditionalFields({
      user: {
        role: { type: 'string', input: false },
      },
    }),
  ],
})

export const { signIn, signUp, signOut, useSession, getSession } = authClient
