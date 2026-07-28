// Public read endpoints for the DB-backed NewsPost feed.
// News management (create/update/delete + approve/reject) lives in
// admin-news.ts under /admin/news.

import type { FastifyPluginAsync } from 'fastify'

export const autoPrefix = '/news'

const ALLOWED_CATEGORIES = new Set(['announcement', 'industry', 'event', 'guide'])

const route: FastifyPluginAsync = async (fastify) => {
  // Featured — top isHighlighted posts by view count. Registered BEFORE
  // /:slug so 'featured' isn't captured as a slug.
  fastify.get('/featured', async (request) => {
    const { limit } = request.query as { limit?: string }
    const take = Math.min(Math.max(parseInt(limit ?? '5', 10) || 5, 1), 20)
    const items = await fastify.prisma.newsPost.findMany({
      where: { status: 'published', isHighlighted: true },
      orderBy: [{ viewCount: 'desc' }, { publishedAt: 'desc' }],
      take,
      select: PUBLIC_FIELDS,
    })
    return { items }
  })

  // Paginated list — published only, optional category + free-text search.
  fastify.get('/', async (request) => {
    const q = request.query as { page?: string; category?: string; search?: string }
    const page  = Math.max(parseInt(q.page ?? '1', 10) || 1, 1)
    const size  = 12
    const where: Record<string, unknown> = { status: 'published' }
    if (q.category && ALLOWED_CATEGORIES.has(q.category)) where.category = q.category
    if (q.search) {
      where.OR = [
        { title:   { contains: q.search, mode: 'insensitive' } },
        { excerpt: { contains: q.search, mode: 'insensitive' } },
        { content: { contains: q.search, mode: 'insensitive' } },
      ]
    }
    const [items, total] = await Promise.all([
      fastify.prisma.newsPost.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip: (page - 1) * size,
        take: size,
        select: PUBLIC_FIELDS,
      }),
      fastify.prisma.newsPost.count({ where }),
    ])
    return { items, total, page, size, totalPages: Math.max(Math.ceil(total / size), 1) }
  })

  // Detail by slug — increments viewCount as a side effect. Best-effort:
  // if the increment fails we still return the post.
  fastify.get('/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string }
    const post = await fastify.prisma.newsPost.findFirst({
      where: { slug, status: 'published' },
      select: DETAIL_FIELDS,
    })
    if (!post) return reply.code(404).send({ error: 'not found' })
    fastify.prisma.newsPost
      .update({ where: { id: post.id }, data: { viewCount: { increment: 1 } } })
      .catch((err) => fastify.log.warn({ err, slug }, 'newspost viewCount increment failed'))
    return { post: { ...post, viewCount: post.viewCount + 1 } }
  })
}

// Field selects — kept tight so we never leak rejectionReason / approvedBy
// on public endpoints.
const PUBLIC_FIELDS = {
  id: true, title: true, slug: true, excerpt: true, imageUrl: true,
  category: true, isHighlighted: true, viewCount: true, publishedAt: true,
  author: { select: { name: true, image: true } },
} as const

const DETAIL_FIELDS = {
  id: true, title: true, slug: true, excerpt: true, content: true, imageUrl: true,
  category: true, isHighlighted: true, viewCount: true, publishedAt: true, updatedAt: true,
  author: { select: { name: true, image: true } },
} as const

export default route
