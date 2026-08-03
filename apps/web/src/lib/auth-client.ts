import { createAuthClient } from 'better-auth/react'
import { inferAdditionalFields } from 'better-auth/client/plugins'

// `role` is declared as an additionalField on the server (apps/api/src/
// plugins/auth.ts). Mirroring it here via the inferAdditionalFields plugin
// makes it show up in TypeScript inference for signIn/signUp/getSession
// responses, so `result.data.user.role` type-checks without casts and
// downstream consumers (e.g. sign-in redirect) get autocomplete.
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
  plugins: [
    inferAdditionalFields({
      user: {
        // `input: false` mirrors the server config (auth.ts:99) — users
        // cannot set their own role at sign-up; the server assigns
        // default 'USER' and admins promote via the admin panel. Without
        // input:false the plugin makes `role` a required arg to
        // signUp.email(), breaking every registration form.
        role: { type: 'string', input: false },
      },
    }),
  ],
})

export const { signIn, signUp, signOut, useSession, getSession } = authClient
