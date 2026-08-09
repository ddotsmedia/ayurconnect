#!/usr/bin/env tsx
// scripts/create-admin.ts — Create an admin user via Better Auth's own API.
//
// Why this exists: manually INSERTing into "User" + "Account" tables to
// create an admin bypasses Better Auth's password hasher (scrypt with a
// version-specific serialization). Hand-crafted hashes don't verify at
// login. This script uses Better Auth's `api.signUpEmail` which produces
// the correct hash format for whatever version is installed, then
// UPDATEs the role via Prisma.
//
// Usage (on the VPS, where DATABASE_URL + BETTER_AUTH_SECRET are set):
//
//   ADMIN_EMAIL=admin3@ayurconnect.com \
//   ADMIN_PASSWORD='pick-a-strong-one-here' \
//   ADMIN_NAME='Admin User' \
//   pnpm tsx scripts/create-admin.ts
//
// NEVER hard-code secrets in this file. NEVER commit the ADMIN_PASSWORD.
// The credentials come from env vars typed at the command line only.
//
// Idempotent-ish: if the user already exists, signup fails cleanly with
// "user already exists" and the script attempts the role UPDATE anyway.
// Safe to re-run to re-promote an existing account.

import 'dotenv/config'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { PrismaClient } from '@prisma/client'

const email    = process.env.ADMIN_EMAIL
const password = process.env.ADMIN_PASSWORD
const name     = process.env.ADMIN_NAME ?? 'Admin User'

if (!email || !password) {
  console.error('ERROR: ADMIN_EMAIL and ADMIN_PASSWORD env vars are required.')
  console.error('  Example: ADMIN_EMAIL=admin3@x.com ADMIN_PASSWORD=... pnpm tsx scripts/create-admin.ts')
  process.exit(1)
}
if (password.length < 8) {
  console.error('ERROR: ADMIN_PASSWORD must be at least 8 characters.')
  process.exit(1)
}
if (!process.env.BETTER_AUTH_SECRET) {
  console.error('ERROR: BETTER_AUTH_SECRET env var not set. Cannot produce correct hash.')
  console.error('  On the VPS: source /opt/ayurconnect/apps/api/.env before running.')
  process.exit(1)
}

const prisma = new PrismaClient()

// Minimal Better Auth instance — must match prod config on the pieces that
// affect password hashing. The prod plugin at apps/api/src/plugins/auth.ts
// does NOT override the default hasher, so this bare config produces the
// exact same hash format prod expects.
const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  secret:   process.env.BETTER_AUTH_SECRET,
  basePath: '/auth',
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    requireEmailVerification: false,
  },
  user: {
    additionalFields: {
      role: { type: 'string', defaultValue: 'USER', input: false },
    },
  },
})

async function main() {
  console.log(`Creating admin: ${email}`)

  // Try signup via Better Auth. If the user already exists this will throw
  // — we swallow that and fall through to the role UPDATE so the script
  // stays idempotent.
  let signupOk = false
  try {
    await auth.api.signUpEmail({
      body: { email, password, name },
    })
    signupOk = true
    console.log('  ✓ signUpEmail succeeded — User + Account rows created')
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (/already exists|already registered|already in use|user_exists/i.test(msg)) {
      console.log('  ↺ user already exists — will promote role only')
    } else {
      console.error('  ✗ signUpEmail failed:', msg)
      throw err
    }
  }

  // Promote to ADMIN. Uppercase (verified in commit b1b67d6 — the admin
  // gate compares role === 'ADMIN').
  const updated = await prisma.user.update({
    where: { email },
    data:  { role: 'ADMIN', emailVerified: true },
    select: { id: true, email: true, role: true, emailVerified: true, createdAt: true },
  })
  console.log('  ✓ role promoted to ADMIN')

  // Sanity check: read back with the Account row so we can eyeball the
  // hash format is Better Auth's, not something else.
  const account = await prisma.account.findFirst({
    where:  { userId: updated.id, providerId: 'credential' },
    select: { providerId: true, password: true },
  })
  const hashPrefix = account?.password?.slice(0, 20) ?? '(no credential row)'

  console.log('\nResult:')
  console.log('  id:            ', updated.id)
  console.log('  email:         ', updated.email)
  console.log('  role:          ', updated.role)
  console.log('  emailVerified: ', updated.emailVerified)
  console.log('  createdAt:     ', updated.createdAt.toISOString())
  console.log('  providerId:    ', account?.providerId ?? '(none)')
  console.log('  hash_prefix:   ', hashPrefix)
  console.log('  hash_len:      ', account?.password?.length ?? 0)
  console.log('')
  console.log(signupOk
    ? '✓ Done. Sign in at /sign-in with the email+password you just provided.'
    : '↺ Existing account re-promoted. If login still fails, the password is different from what you typed here — delete + re-run.'
  )
}

main()
  .catch((err) => { console.error(err); process.exit(1) })
  .finally(() => prisma.$disconnect())
