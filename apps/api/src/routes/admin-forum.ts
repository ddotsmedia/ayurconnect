// Admin-only moderation queue for forum Posts + Comments.
//
// Companion to admin.ts tRPC forumModerationRouter — that router owns the
// approve/reject mutations (used by the /admin/forum React page). This REST
// file exposes the read endpoints (list-by-status) and a raw approve/reject
// path for curl/mobile clients that don't speak tRPC.
//
// Auth: gated by requireAdmin on every route (addHook below).
// Backfill: existing rows were marked 'approved' by migration
// 20260902000000_add_ugc_moderation so nothing disappears at deploy.

import type { FastifyPluginAsync } from 'fastify'

export const autoPrefix = '/admin/forum'

const STATUS_VALUES = ['pending', 'approved', 'rejected', 'all'] as const
type StatusValue = (typeof STATUS_VALUES)[number]

function parseStatus(input: unknown): StatusValue {
  return typeof input === 'string' && (STATUS_VALUES as readonly string[]).includes(input)
    ? (input as StatusValue)
    : 'pending'
}

const adminForum: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.requireAdmin)

  // GET /admin/forum/posts?status=pending|approved|rejected|all
  // Default is 'pending' — this is the moderation queue.
  fastify.get('/posts', async (request) => {
    const q = request.query as Record<string, unknown>
    const status = parseStatus(q.status)
    const limitNum = Math.min(Number(q.limit) || 50, 200)
    const where: Record<string, unknown> = {}
    if (status !== 'all') where.moderationStatus = status

    const [posts, counts] = await Promise.all([
      fastify.prisma.post.findMany({
        where,
        include: {
          user:     { select: { id: true, name: true, email: true } },
          _count:   { select: { comments: true, upvotes: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limitNum,
      }),
      fastify.prisma.post.groupBy({
        by: ['moderationStatus'],
        _count: { _all: true },
      }),
    ])
    const byStatus: Record<string, number> = { pending: 0, approved: 0, rejected: 0 }
    for (const row of counts) byStatus[row.moderationStatus] = row._count._all
    return { posts, counts: byStatus }
  })

  // GET /admin/forum/comments?status=... — same shape as /posts.
  fastify.get('/comments', async (request) => {
    const q = request.query as Record<string, unknown>
    const status = parseStatus(q.status)
    const limitNum = Math.min(Number(q.limit) || 50, 200)
    const where: Record<string, unknown> = {}
    if (status !== 'all') where.moderationStatus = status

    const [comments, counts] = await Promise.all([
      fastify.prisma.comment.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          post: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limitNum,
      }),
      fastify.prisma.comment.groupBy({
        by: ['moderationStatus'],
        _count: { _all: true },
      }),
    ])
    const byStatus: Record<string, number> = { pending: 0, approved: 0, rejected: 0 }
    for (const row of counts) byStatus[row.moderationStatus] = row._count._all
    return { comments, counts: byStatus }
  })

  // Approve / reject fallbacks for non-tRPC clients — the React admin UI
  // calls the tRPC mutations (which also fire notifications on approve).
  // These plain-REST endpoints only flip the columns; skip if you want
  // notification side-effects.

  fastify.post('/posts/:id/approve', async (request, reply) => {
    const { id } = request.params as { id: string }
    const post = await fastify.prisma.post.update({
      where: { id },
      data: { moderationStatus: 'approved', moderationReason: null },
    })
    return reply.send({ ok: true, id: post.id })
  })

  fastify.post('/posts/:id/reject', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { reason } = request.body as { reason?: string }
    const trimmed = typeof reason === 'string' ? reason.trim().slice(0, 1000) : ''
    if (trimmed.length < 10) return reply.code(400).send({ error: 'reason (≥10 chars) required' })
    const post = await fastify.prisma.post.update({
      where: { id },
      data: { moderationStatus: 'rejected', moderationReason: trimmed },
    })
    return reply.send({ ok: true, id: post.id })
  })

  fastify.post('/comments/:id/approve', async (request, reply) => {
    const { id } = request.params as { id: string }
    const c = await fastify.prisma.comment.update({
      where: { id },
      data: { moderationStatus: 'approved', moderationReason: null },
    })
    return reply.send({ ok: true, id: c.id })
  })

  fastify.post('/comments/:id/reject', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { reason } = request.body as { reason?: string }
    const trimmed = typeof reason === 'string' ? reason.trim().slice(0, 1000) : ''
    if (trimmed.length < 10) return reply.code(400).send({ error: 'reason (≥10 chars) required' })
    const c = await fastify.prisma.comment.update({
      where: { id },
      data: { moderationStatus: 'rejected', moderationReason: trimmed },
    })
    return reply.send({ ok: true, id: c.id })
  })
}

export default adminForum
