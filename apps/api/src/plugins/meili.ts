import fp from 'fastify-plugin'
import { MeiliSearch } from 'meilisearch'

declare module 'fastify' {
  interface FastifyInstance {
    meili: MeiliSearch
  }
}

export default fp(async (fastify) => {
  const meili = new MeiliSearch({
    host: process.env.MEILI_HOST ?? 'http://localhost:7700',
    apiKey: process.env.MEILI_KEY,
  })

  // Probe (warn-only); real index creation happens lazily in Phase 5 search wiring.
  // Not awaited: a Meilisearch that accepts the connection but never answers
  // must not stop the API from opening its port.
  void meili.health().catch((err: unknown) => {
    fastify.log.warn({ err }, 'meilisearch unreachable at boot')
  })

  fastify.decorate('meili', meili)
}, { name: 'meili' })
