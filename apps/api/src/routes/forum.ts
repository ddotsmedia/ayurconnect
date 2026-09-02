import type { FastifyPluginAsync } from 'fastify'
import { moderate } from '../lib/moderation.js'
// createNotification moved to admin approve mutation — see admin.ts tRPC router.

export const autoPrefix = '/forum'

const forum: FastifyPluginAsync = async (fastify) => {
  fastify.get('/posts', async (request) => {
    const { page = '1', limit = '10', category, language } = request.query as Record<string, string>
    const pageNum = Number(page) || 1
    const limitNum = Number(limit) || 10
    // Public forum feed: only approved posts. Admin-side listing uses
    // /admin/forum/posts (with ?status=pending|rejected|all) instead.
    // Pre-existing rows were backfilled to 'approved' by migration
    // 20260902000000_add_ugc_moderation, so nothing vanishes at deploy.
    const where: Record<string, unknown> = { moderationStatus: 'approved' }
    if (category) where.category = category
    if (language) where.language = language

    const [posts, total] = await Promise.all([
      fastify.prisma.post.findMany({
        where,
        include: {
          user: { select: { id: true, name: true } },
          comments: {
            // Nested include also filtered — a rejected reply on an approved
            // post must not surface publicly. Same backfill applies.
            where: { moderationStatus: 'approved' },
            include: { user: { select: { id: true, name: true } } },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      }),
      fastify.prisma.post.count({ where }),
    ])

    return {
      posts,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    }
  })

  fastify.get('/posts/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const post = await fastify.prisma.post.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true } },  // public forum — never leak email
        comments: {
          where: { moderationStatus: 'approved' },
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'asc' },
        },
        upvotes: { select: { userId: true } },
      },
    })
    // Pending or rejected posts return 404 to the public — indistinguishable
    // from a truly missing/unpublished post. Admin views the row via
    // /admin/forum with its own unfiltered fetch.
    if (!post || post.moderationStatus !== 'approved') {
      return reply.code(404).send({ error: 'Post not found' })
    }
    return {
      ...post,
      upvoteCount: post.upvotes.length,
      upvotes: undefined,
    }
  })

  fastify.post('/posts/:id/upvote', { preHandler: fastify.requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const userId = request.session!.user.id
    try {
      await fastify.prisma.upvote.create({ data: { userId, postId: id } })
      const count = await fastify.prisma.upvote.count({ where: { postId: id } })
      return reply.code(201).send({ upvoted: true, count })
    } catch {
      // already upvoted -> toggle off
      await fastify.prisma.upvote.deleteMany({ where: { userId, postId: id } })
      const count = await fastify.prisma.upvote.count({ where: { postId: id } })
      return { upvoted: false, count }
    }
  })

  fastify.post('/posts', { preHandler: fastify.requireSession }, async (request, reply) => {
    const { title: rawTitle, content: rawContent, category, language = 'en' } = request.body as Record<string, string>
    if (!rawTitle || !rawContent || !category) {
      return reply.code(400).send({ error: 'title, content, category required' })
    }
    // Length caps so a 10MB post can't slip through. Title is single-line, body is
    // long-form but bounded; both are trimmed and length-checked before moderation.
    const title   = rawTitle.trim().slice(0, 500)
    const content = rawContent.trim().slice(0, 20000)
    if (!title || !content) {
      return reply.code(400).send({ error: 'title and content must be non-empty after trimming' })
    }
    const userId = request.session!.user.id

    // AI moderation on title + body — block obvious abuse / spam / medical-fraud.
    const m = await moderate(`${title}\n\n${content}`)
    if (m.blocked) {
      return reply.code(422).send({
        error: 'Post couldn\'t be published.',
        reason: m.reason,
        verdict: m.verdict,
        code: 'moderation-blocked',
      })
    }

    // Two-gate moderation: AI moderate() above blocks obvious abuse pre-insert;
    // human admin approves borderline content in /admin/forum. Explicit
    // 'pending' here (redundant with schema @default but self-documenting)
    // means a post is invisible on the public feed until an admin approves.
    const post = await fastify.prisma.post.create({
      data: { title, content, category, language, userId, moderationStatus: 'pending' },
      include: { user: { select: { id: true, name: true } } },
    })
    // 202 (not 201) — the post is accepted but not yet public.
    return reply.code(202).send({ ...post, awaitingModeration: true })
  })

  fastify.post('/posts/:id/comments', { preHandler: fastify.requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const { content: rawContent } = request.body as { content?: string }
    if (!rawContent) return reply.code(400).send({ error: 'content required' })
    const content = rawContent.trim().slice(0, 4000)
    if (!content) return reply.code(400).send({ error: 'content must be non-empty after trimming' })
    const userId = request.session!.user.id

    // AI moderation
    const m = await moderate(content)
    if (m.blocked) {
      return reply.code(422).send({
        error: 'Reply couldn\'t be posted.',
        reason: m.reason,
        verdict: m.verdict,
        code: 'moderation-blocked',
      })
    }

    // Same two-gate model as posts — see POST /posts. Notification to the
    // post author is still fired (below) so the author knows a reply is
    // queued, but the public reply list won't show it until approved.
    const comment = await fastify.prisma.comment.create({
      data: { content, postId: id, userId, moderationStatus: 'pending' },
      include: { user: { select: { id: true, name: true } } },
    })

    // Author notification MOVED to the admin approve mutation
    // (adminRouter.forumModeration.approveComment). Firing it here would
    // send a "you got a reply" ping that links to a post where the reply
    // is still hidden (pending). Author is notified only when the reply
    // becomes visible.

    // 202: accepted, awaiting moderation. Client renders a "your reply is
    // being reviewed" toast rather than optimistically appending it to
    // the thread.
    return reply.code(202).send({ ...comment, awaitingModeration: true })
  })

  fastify.delete('/posts/:id', { preHandler: fastify.requireAdmin }, async (request, reply) => {
    const { id } = request.params as { id: string }
    await fastify.prisma.post.delete({ where: { id } })
    return reply.code(204).send()
  })

  fastify.delete('/comments/:id', { preHandler: fastify.requireAdmin }, async (request, reply) => {
    const { id } = request.params as { id: string }
    await fastify.prisma.comment.delete({ where: { id } })
    return reply.code(204).send()
  })

  fastify.get('/categories', async () => [
    { id: 'doctor-discussion', name: 'Doctor Discussions', description: 'verified doctors only' },
    { id: 'patient-forum', name: 'Patient Forum', description: 'Patient experiences and questions' },
    { id: 'webinar', name: 'Webinars & Events', description: 'Ayurveda webinars and events' },
    { id: 'research', name: 'Research & Studies', description: 'Latest Ayurveda research' },
  ])
}

export default forum
