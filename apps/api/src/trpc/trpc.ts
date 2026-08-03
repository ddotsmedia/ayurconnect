// tRPC initialisation: context factory, error formatter, base procedures.
// Adminships piggyback on the same Better-Auth session that the REST
// admin routes use — see apps/api/src/plugins/auth.ts for how req.session
// gets populated on every request via the auth plugin's onRequest hook.
//
// The context intentionally exposes `prisma` and a minimal `session`
// shape directly (not via the Fastify augmentation) so the AppRouter's
// inferred type can be imported by apps/web without dragging Fastify
// module-augmentation into web's tsconfig.

import { initTRPC, TRPCError } from '@trpc/server'
import type { CreateFastifyContextOptions } from '@trpc/server/adapters/fastify'
import type { PrismaClient } from '@prisma/client'
import superjson from 'superjson'

type SessionUser = { id: string; email: string; role: string; name?: string | null }
type Session = { user: SessionUser } | null

// ─── Context ─────────────────────────────────────────────────────────
// The Fastify adapter passes {req, res}. Both `session` and `prisma`
// are decorated onto req/server by our auth + db plugins; we cast here
// so the tRPC layer doesn't depend on their module augmentations.
export function createContext({ req }: CreateFastifyContextOptions) {
  const anyReq = req as unknown as { session?: Session; server: { prisma: PrismaClient } }
  return {
    session: anyReq.session ?? null,
    prisma:  anyReq.server.prisma,
    req,
  }
}
export type Context = Awaited<ReturnType<typeof createContext>>

// ─── Init ─────────────────────────────────────────────────────────────
const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape }) {
    return shape
  },
})

// ─── Base procedures ──────────────────────────────────────────────────
export const router = t.router
export const publicProcedure = t.procedure

// Any authenticated user (session cookie present + valid)
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'session required' })
  }
  return next({ ctx: { ...ctx, session: ctx.session } })
})

// Admin-only (role === 'ADMIN'). Mirrors fastify.requireAdmin behaviour.
export const adminProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'session required' })
  }
  if (ctx.session.user.role !== 'ADMIN') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'admin only' })
  }
  return next({ ctx: { ...ctx, session: ctx.session } })
})
