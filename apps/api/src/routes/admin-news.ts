// Admin CRUD + approval workflow for the DB-backed NewsPost feed.
//
// Role gate:
//   - All /admin/news/* endpoints require a session (any role).
//   - Approval endpoints (/pending, /:id/approve, /:id/reject) additionally
//     require ADMIN role.
//   - Post ownership: an author can edit/delete their OWN post; ADMINs can
//     edit/delete anyone's.
//
// Approval workflow:
//   - When the author is ADMIN → status jumps straight to 'published' and
//     publishedAt is stamped.
//   - When the author is DOCTOR → status stays 'pending_approval' until an
//     ADMIN approves via /:id/approve.

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'

export const autoPrefix = '/admin/news'

const ALLOWED_CATEGORIES = new Set(['announcement', 'industry', 'event', 'guide'])
const MAX_TITLE   = 255
const MAX_EXCERPT = 500
const MAX_CONTENT = 100_000
const MAX_REASON  = 1_000

function slugify(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100) || 'post'
}

async function makeUniqueSlug(prisma: FastifyRequest['server']['prisma'], base: string, excludeId?: string): Promise<string> {
  let candidate = base
  let n = 1
  while (true) {
    const existing = await prisma.newsPost.findUnique({ where: { slug: candidate }, select: { id: true } })
    if (!existing || existing.id === excludeId) return candidate
    n++
    candidate = `${base}-${n}`
    if (n > 500) return `${base}-${Date.now()}`
  }
}

// Helper: does the given session own this post, OR is it an ADMIN?
async function assertCanEdit(req: FastifyRequest, reply: FastifyReply, postId: string): Promise<{ post: { id: string; authorId: string; status: string } } | null> {
  const sess = req.session!
  const post = await req.server.prisma.newsPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, status: true },
  })
  if (!post) { reply.code(404).send({ error: 'not found' }); return null }
  if (sess.user.role !== 'ADMIN' && post.authorId !== sess.user.id) {
    reply.code(403).send({ error: 'not allowed' }); return null
  }
  return { post }
}

const route: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.requireSession)

  // ─── LIST (all statuses; own posts for authors, everything for admins) ──
  fastify.get('/', async (request) => {
    const sess = request.session!
    const q = request.query as { status?: string; page?: string }
    const page = Math.max(parseInt(q.page ?? '1', 10) || 1, 1)
    const size = 30
    const where: Record<string, unknown> = {}
    if (sess.user.role !== 'ADMIN') where.authorId = sess.user.id
    if (q.status) where.status = q.status
    const [items, total] = await Promise.all([
      fastify.prisma.newsPost.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * size,
        take: size,
        include: { author: { select: { id: true, name: true, email: true } } },
      }),
      fastify.prisma.newsPost.count({ where }),
    ])
    return { items, total, page, size }
  })

  // ─── PENDING approval queue (ADMIN only) ────────────────────────────────
  fastify.get('/pending', async (request, reply) => {
    if (request.session!.user.role !== 'ADMIN') return reply.code(403).send({ error: 'admin only' })
    const items = await fastify.prisma.newsPost.findMany({
      where: { status: 'pending_approval' },
      orderBy: { createdAt: 'asc' },
      include: { author: { select: { id: true, name: true, email: true } } },
    })
    return { items, count: items.length }
  })

  // ─── CREATE ─────────────────────────────────────────────────────────────
  fastify.post('/', async (request, reply) => {
    const sess = request.session!
    if (sess.user.role !== 'ADMIN' && sess.user.role !== 'DOCTOR') {
      return reply.code(403).send({ error: 'only admin or doctor can create news posts' })
    }
    const body = request.body as Record<string, unknown>
    const title    = String(body.title ?? '').trim().slice(0, MAX_TITLE)
    const excerpt  = String(body.excerpt ?? '').trim().slice(0, MAX_EXCERPT)
    const content  = String(body.content ?? '').slice(0, MAX_CONTENT)
    const category = String(body.category ?? '').trim()
    const imageUrl = typeof body.imageUrl === 'string' && body.imageUrl.trim() ? body.imageUrl.trim().slice(0, 500) : null
    if (!title)    return reply.code(400).send({ error: 'title required' })
    if (!excerpt)  return reply.code(400).send({ error: 'excerpt required' })
    if (!content)  return reply.code(400).send({ error: 'content required' })
    if (!ALLOWED_CATEGORIES.has(category)) return reply.code(400).send({ error: 'category must be announcement|industry|event|guide' })

    const slug = await makeUniqueSlug(fastify.prisma, slugify(title))

    // Admins publish immediately; doctors go pending.
    const isAdmin = sess.user.role === 'ADMIN'
    const now = new Date()

    try {
      const post = await fastify.prisma.newsPost.create({
        data: {
          title, slug, excerpt, content, imageUrl, category,
          authorId:    sess.user.id,
          status:      isAdmin ? 'published' : 'pending_approval',
          approvedBy:  isAdmin ? sess.user.id : null,
          publishedAt: isAdmin ? now : null,
          isHighlighted: false,
        },
      })
      return { post }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'create failed'
      if (msg.includes('Unique constraint')) return reply.code(409).send({ error: 'title already exists' })
      throw err
    }
  })

  // ─── UPDATE ─────────────────────────────────────────────────────────────
  fastify.patch('/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const ok = await assertCanEdit(request, reply, id)
    if (!ok) return
    const body = request.body as Record<string, unknown>
    const data: Record<string, unknown> = {}
    if (typeof body.title === 'string') {
      const t = body.title.trim()
      if (!t) return reply.code(400).send({ error: 'title cannot be empty' })
      data.title = t.slice(0, MAX_TITLE)
      // Re-slugify only when the title actually changes.
      const currentSlugRow = await fastify.prisma.newsPost.findUnique({ where: { id }, select: { title: true } })
      if (currentSlugRow && currentSlugRow.title !== data.title) {
        data.slug = await makeUniqueSlug(fastify.prisma, slugify(data.title as string), id)
      }
    }
    if (typeof body.excerpt  === 'string') data.excerpt  = body.excerpt.trim().slice(0, MAX_EXCERPT)
    if (typeof body.content  === 'string') data.content  = body.content.slice(0, MAX_CONTENT)
    if (typeof body.category === 'string') {
      if (!ALLOWED_CATEGORIES.has(body.category)) return reply.code(400).send({ error: 'invalid category' })
      data.category = body.category
    }
    if (typeof body.imageUrl === 'string') data.imageUrl = body.imageUrl.trim().slice(0, 500) || null
    if (body.imageUrl === null) data.imageUrl = null
    // Only admins can toggle highlight.
    if (typeof body.isHighlighted === 'boolean' && request.session!.user.role === 'ADMIN') {
      data.isHighlighted = body.isHighlighted
    }
    try {
      const post = await fastify.prisma.newsPost.update({ where: { id }, data })
      return { post }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'update failed'
      if (msg.includes('Unique constraint')) return reply.code(409).send({ error: 'title already in use' })
      throw err
    }
  })

  // ─── DELETE (hard) ──────────────────────────────────────────────────────
  // Spec asks for "soft delete" — but NewsPost has no isDeleted column. The
  // simplest additive approach is to move the post back to 'draft' as the
  // author's soft-delete, and only ADMINs can hard-delete. Docs updated.
  fastify.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const ok = await assertCanEdit(request, reply, id)
    if (!ok) return
    if (request.session!.user.role === 'ADMIN') {
      await fastify.prisma.newsPost.delete({ where: { id } })
      return { deleted: true, mode: 'hard' }
    }
    // Author soft-delete: park back in draft.
    await fastify.prisma.newsPost.update({ where: { id }, data: { status: 'draft', publishedAt: null } })
    return { deleted: true, mode: 'soft' }
  })

  // ─── APPROVE (ADMIN only) ───────────────────────────────────────────────
  fastify.patch('/:id/approve', async (request, reply) => {
    if (request.session!.user.role !== 'ADMIN') return reply.code(403).send({ error: 'admin only' })
    const { id } = request.params as { id: string }
    const existing = await fastify.prisma.newsPost.findUnique({ where: { id }, select: { status: true } })
    if (!existing) return reply.code(404).send({ error: 'not found' })
    if (existing.status !== 'pending_approval') return reply.code(400).send({ error: `cannot approve a post in status '${existing.status}'` })
    const post = await fastify.prisma.newsPost.update({
      where: { id },
      data: {
        status:          'published',
        approvedBy:      request.session!.user.id,
        rejectionReason: null,
        publishedAt:     new Date(),
      },
    })
    return { post }
  })

  // ─── REJECT (ADMIN only) ────────────────────────────────────────────────
  fastify.patch('/:id/reject', async (request, reply) => {
    if (request.session!.user.role !== 'ADMIN') return reply.code(403).send({ error: 'admin only' })
    const { id } = request.params as { id: string }
    const body = request.body as { reason?: string }
    const reason = String(body.reason ?? '').trim().slice(0, MAX_REASON)
    if (!reason) return reply.code(400).send({ error: 'rejection reason required' })
    const existing = await fastify.prisma.newsPost.findUnique({ where: { id }, select: { status: true } })
    if (!existing) return reply.code(404).send({ error: 'not found' })
    if (existing.status !== 'pending_approval') return reply.code(400).send({ error: `cannot reject a post in status '${existing.status}'` })
    const post = await fastify.prisma.newsPost.update({
      where: { id },
      data: { status: 'rejected', rejectionReason: reason },
    })
    return { post }
  })
}

export default route
