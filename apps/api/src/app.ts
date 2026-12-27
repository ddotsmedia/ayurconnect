import * as path from 'node:path'
import AutoLoad, { type AutoloadPluginOptions } from '@fastify/autoload'
import fp from 'fastify-plugin'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export type AppOptions = Partial<AutoloadPluginOptions>

const options: AppOptions = {}

// Wrapped in fp so plugin decorators (fastify.auth, fastify.prisma, ...)
// propagate to the root server instance.
const app = fp(async (fastify, opts: AppOptions) => {
  await fastify.register(AutoLoad, {
    dir: path.join(__dirname, 'plugins'),
    options: opts,
    forceESM: true,
  })

  await fastify.register(AutoLoad, {
    dir: path.join(__dirname, 'routes'),
    options: opts,
    forceESM: true,
  })

  // ─── Bootstrap Meilisearch indexes + embed missing herb vectors ──────────
  // Both run on boot. Failure non-fatal: search/semantic just return empty.
  fastify.addHook('onReady', async () => {
    // DETACHED (not awaited): see the embedding note below, same reason.
    void (async () => {
      try {
        const { ensureIndexes, reindexAll } = await import('./lib/search-sync.js')
        await ensureIndexes(fastify)
        const counts = await reindexAll(fastify)
        fastify.log.info({ counts }, 'meilisearch: indexes bootstrapped')
      } catch (err) {
        fastify.log.warn({ err }, 'meilisearch: bootstrap failed (search will return empty)')
      }
    })()

    // ─── Start hourly Ayurveda job importer cron ────────────────────────
    // Runs once 10s after boot, then on the configured schedule (default
    // hourly @ top of hour, IST). See cron/importerCron.ts for env knobs.
    try {
      const { startJobImportCron } = await import('./cron/importerCron.js')
      startJobImportCron(fastify)
    } catch (err) {
      fastify.log.warn({ err }, 'jobImporter cron: failed to start (non-fatal)')
    }

    // ─── Start 15-min appointment reminder + post-visit review-prompt cron ──
    // Fires WhatsApp + email + in-app reminders at 24h and 1h before each
    // confirmed appointment, and prompts patients for a review 4-24h after
    // the appointment time. Dedupes via reminded24hAt/reminded1hAt/reviewPrompted
    // columns on Appointment so multiple cron passes never double-send.
    try {
      const { startAppointmentReminderCron } = await import('./cron/appointmentReminders.js')
      startAppointmentReminderCron(fastify)
    } catch (err) {
      fastify.log.warn({ err }, 'appointment-reminder cron: failed to start (non-fatal)')
    }

    // ─── Daily 8 AM IST job match digest cron (Phase A) ───────────────
    try {
      const { registerJobDigestCron } = await import('./cron/jobDigest.js')
      registerJobDigestCron(fastify)
    } catch (err) {
      fastify.log.warn({ err }, 'job-digest cron: failed to start (non-fatal)')
    }

    // ─── Start weekly Sunday-7pm health-journal summary cron ────────────
    // For each user with 3+ journal entries that week, generates the AI
    // summary and emails + notifies them.
    try {
      const { startJournalSummaryCron } = await import('./cron/journalSummary.js')
      startJournalSummaryCron(fastify)
    } catch (err) {
      fastify.log.warn({ err }, 'journal-summary cron: failed to start (non-fatal)')
    }

    // Embed any herbs / research papers missing a vector (one-time on first
    // boot after migration, then no-op on subsequent boots). Free Gemini
    // quota easily covers ~145 herbs + ~50 papers.
    //
    // DETACHED (not awaited): a slow or failing embedding provider — e.g. an
    // expired Gemini key that retries — must never delay `onReady` from
    // resolving, or Fastify won't bind the port and the deploy smoke test hits
    // a connection-refused/502 before the server is listening (seen 2026-06-09).
    void (async () => {
    try {
      const { embedTexts, toVectorLiteral, embeddingsEnabled } = await import('./lib/embeddings.js')
      if (!embeddingsEnabled()) {
        fastify.log.info('embeddings: GOOGLE_API_KEY not set, skipping')
        return
      }

      // ── Herbs ──
      const missingHerbs = await fastify.prisma.$queryRaw<Array<{ id: string; name: string; sanskrit: string | null; english: string | null; malayalam: string | null; rasa: string | null; virya: string | null; description: string | null; uses: string | null }>>`
        SELECT id, name, sanskrit, english, malayalam, rasa, virya, description, uses
        FROM "Herb" WHERE embedding IS NULL`
      if (missingHerbs.length > 0) {
        fastify.log.info({ count: missingHerbs.length }, 'embeddings: indexing herbs missing vectors')
        const texts = missingHerbs.map((h) => [
          h.name, h.sanskrit, h.english, h.malayalam,
          h.rasa ? `Rasa: ${h.rasa}` : '',
          h.virya ? `Virya: ${h.virya}` : '',
          h.description ?? '',
          h.uses ? `Uses: ${h.uses}` : '',
        ].filter(Boolean).join('. '))
        const vectors = await embedTexts(texts, 4)
        let ok = 0
        for (let i = 0; i < missingHerbs.length; i++) {
          const v = vectors[i]
          if (!v) continue
          await fastify.prisma.$executeRawUnsafe(`UPDATE "Herb" SET embedding = $1::vector WHERE id = $2`, toVectorLiteral(v), missingHerbs[i].id)
          ok++
        }
        fastify.log.info({ embedded: ok, total: missingHerbs.length }, 'embeddings: herbs indexed')
      } else {
        fastify.log.info('embeddings: all herbs indexed')
      }

      // ── Research papers ──
      const missingPapers = await fastify.prisma.$queryRaw<Array<{ id: string; title: string; abstract: string; conditions: string[]; doshas: string[]; studyType: string | null }>>`
        SELECT id, title, abstract, conditions, doshas, "studyType"
        FROM "ResearchPaper" WHERE embedding IS NULL`
      if (missingPapers.length > 0) {
        fastify.log.info({ count: missingPapers.length }, 'embeddings: indexing research papers missing vectors')
        const texts = missingPapers.map((p) => [
          p.title,
          p.abstract,
          p.conditions.length ? `Conditions: ${p.conditions.join(', ')}` : '',
          p.doshas.length     ? `Doshas: ${p.doshas.join(', ')}`         : '',
          p.studyType         ? `Study type: ${p.studyType}`             : '',
        ].filter(Boolean).join('. '))
        const vectors = await embedTexts(texts, 4)
        let ok = 0
        for (let i = 0; i < missingPapers.length; i++) {
          const v = vectors[i]
          if (!v) continue
          await fastify.prisma.$executeRawUnsafe(`UPDATE "ResearchPaper" SET embedding = $1::vector WHERE id = $2`, toVectorLiteral(v), missingPapers[i].id)
          ok++
        }
        fastify.log.info({ embedded: ok, total: missingPapers.length }, 'embeddings: research papers indexed')
      } else {
        fastify.log.info('embeddings: all research papers indexed')
      }
    } catch (err) {
      fastify.log.warn({ err }, 'embeddings: bootstrap failed (semantic search will be empty)')
    }
    })()
  })
}, { name: 'app' })

export default app
export { app, options }
