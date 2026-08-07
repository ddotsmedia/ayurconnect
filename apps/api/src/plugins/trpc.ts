// Registers the tRPC HTTP handler on the Fastify instance at /trpc.
// Autoloaded via apps/api/src/app.ts (AutoLoad on ./plugins).
//
// Coexists with the REST admin routes — same session, same Prisma,
// same permissions. Web admin dashboard talks to tRPC; external
// consumers (curl, mobile, scripts) keep hitting the REST endpoints.

import fp from 'fastify-plugin'
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify'
import { appRouter, type AppRouter } from '../trpc/root.js'
import { createContext } from '../trpc/trpc.js'

export default fp(async (fastify) => {
  await fastify.register(fastifyTRPCPlugin, {
    prefix: '/trpc',
    trpcOptions: {
      router: appRouter,
      createContext,
      onError({ path, error }) {
        fastify.log.error({ err: error, path }, 'tRPC error')
      },
    } satisfies FastifyTRPCPluginOptions<AppRouter>['trpcOptions'],
  })
})
