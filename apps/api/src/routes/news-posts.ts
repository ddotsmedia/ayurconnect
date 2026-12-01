import type { FastifyPluginAsync } from 'fastify'

export const autoPrefix = '/news-posts'

const newsPostsRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get('/', async (request) => {
    const q = request.query as { category?: string; q?: string; sort?: string; limit?: string }
    const where: Record<string, unknown> = { status: 'published' }
    if (q.category && q.category !== 'All') where.category = q.category
    if (q.q) {
      where.OR = [
        { title: { contains: q.q, mode: 'insensitive' } },
        { excerpt: { contains: q.q, mode: 'insensitive' } },
      ]
    }
    type OB = Record<string, 'asc' | 'desc'>
    let orderBy: OB = { publishedAt: 'desc' }
    if (q.sort === 'views') orderBy = { viewCount: 'desc' }
    else if (q.sort === 'featured') orderBy = { isHighlighted: 'desc' }
    const take = Math.min(Number(q.limit) || 50, 100)
    const items = await fastify.prisma.newsPost.findMany({
      where, orderBy, take,
      select: {
        id: true, slug: true, title: true, excerpt: true, category: true,
        imageUrl: true, isHighlighted: true, viewCount: true,
        publishedAt: true, createdAt: true,
        author: { select: { name: true } },
      },
    })
    return { items, count: items.length }
  })

  fastify.get('/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string }
    const post = await fastify.prisma.newsPost.findFirst({
      where: { slug, status: 'published' },
      include: { author: { select: { name: true } } },
    })
    if (!post) return reply.code(404).send({ error: 'not found' })
    void fastify.prisma.newsPost.update({ where: { id: post.id }, data: { viewCount: { increment: 1 } } })
    return post
  })
}

export default newsPostsRoute
