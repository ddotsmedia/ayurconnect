import type { FastifyPluginAsync } from 'fastify'
import { moderate } from '../lib/moderation.js'
// createNotification for review-received moved to the admin approve mutation
// (adminRouter.reviewModeration.approve) — matches forum.ts: a pending review
// shouldn't ping the doctor/hospital until it becomes public.

export const autoPrefix = '/reviews'

const reviews: FastifyPluginAsync = async (fastify) => {
  // Admin-only unfiltered list — supports ?status=pending|approved|rejected|all
  // for the /admin/reviews moderation UI. Default 'pending' so this endpoint
  // functions as the moderation queue by default; explicit 'all' returns
  // everything (legacy behaviour, kept for the old admin listing).
  fastify.get('/', { preHandler: fastify.requireAdmin }, async (request) => {
    const { page = '1', limit = '20', status = 'all' } = request.query as Record<string, string>
    const pageNum = Number(page) || 1
    const limitNum = Math.min(Number(limit) || 20, 100)
    const where: Record<string, unknown> = {}
    if (status === 'pending' || status === 'approved' || status === 'rejected') {
      where.moderationStatus = status
    }
    const [items, total] = await Promise.all([
      fastify.prisma.review.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          doctor: { select: { id: true, name: true } },
          hospital: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      }),
      fastify.prisma.review.count({ where }),
    ])
    return { reviews: items, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) } }
  })

  fastify.delete('/:id', { preHandler: fastify.requireAdmin }, async (request, reply) => {
    const { id } = request.params as { id: string }
    await fastify.prisma.review.delete({ where: { id } })
    return reply.code(204).send()
  })

  // ─── Public: signed-in users may post a review for a doctor or hospital ──
  // Body: { doctorId?: string, hospitalId?: string, rating: 1-5, comment?: string }
  // One review per (user, doctor) and (user, hospital) — second submission updates the first.
  fastify.post('/', { preHandler: fastify.requireSession }, async (request, reply) => {
    const userId = request.session!.user.id
    const { doctorId, hospitalId, rating, comment } = request.body as {
      doctorId?: string; hospitalId?: string; rating?: number; comment?: string
    }
    if (!doctorId && !hospitalId) return reply.code(400).send({ error: 'doctorId or hospitalId required' })
    if (doctorId && hospitalId)   return reply.code(400).send({ error: 'review one entity at a time' })
    const r = Number(rating)
    if (!Number.isFinite(r) || r < 1 || r > 5) return reply.code(400).send({ error: 'rating must be 1-5' })

    // ─── AI moderation: block abusive / spam / medical-fraud reviews ─────
    if (typeof comment === 'string' && comment.trim().length > 5) {
      const m = await moderate(comment)
      if (m.blocked) {
        return reply.code(422).send({
          error: 'Review couldn\'t be posted.',
          reason: m.reason,
          verdict: m.verdict,
          code: 'moderation-blocked',
        })
      }
    }

    // Idempotent: if the same user already reviewed the same target, update instead.
    const existing = await fastify.prisma.review.findFirst({
      where: doctorId ? { userId, doctorId } : { userId, hospitalId },
    })

    // Editing an existing review re-queues it for moderation — a user could
    // otherwise get a nice review approved, then edit to abuse. Every write
    // → pending → admin re-approves.
    const data = {
      userId,
      doctorId: doctorId ?? null,
      hospitalId: hospitalId ?? null,
      rating: r,
      comment: typeof comment === 'string' && comment.trim() ? comment.trim().slice(0, 2000) : null,
      moderationStatus: 'pending' as const,
      moderationReason: null,
    }

    const review = existing
      ? await fastify.prisma.review.update({ where: { id: existing.id }, data })
      : await fastify.prisma.review.create({ data })

    // review-received notification fired from adminRouter.reviewModeration.approve
    // — see the moved import comment at the top of this file for rationale.

    return {
      review,
      action: existing ? 'updated' : 'created',
      awaitingModeration: true,
    }
  })
}

export default reviews
