import type { FastifyPluginAsync } from 'fastify'

export const autoPrefix = '/admin/clinic-save'

// Admin-only: saves a clinic drafted by /admin/clinic-from-url/preview.
// Always created as 'pending' so it still goes through normal moderation, and
// refuses likely duplicates (same name + area) unless the admin confirms.

const str = (v: unknown, max = 500): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 40) : [])
const url = (v: unknown): string | null => {
  const s = str(v)
  return s && /^https?:\/\/\S+\.\S+/i.test(s) ? s : null
}
const TYPES = ['hospital', 'clinic', 'panchakarma', 'pharmacy', 'wellness']

const adminClinicSave: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.requireAdmin)

  fastify.post('/', async (request, reply) => {
    const b = request.body as Record<string, unknown>
    const name = str(b.name, 200)
    const district = str(b.district, 120)
    if (!name) return reply.code(400).send({ error: 'name required' })
    if (!district) return reply.code(400).send({ error: 'area / city required' })
    const country = typeof b.country === 'string' && /^[A-Z]{2}$/.test(b.country) ? b.country : 'AE'
    const type = typeof b.type === 'string' && TYPES.includes(b.type) ? b.type : 'clinic'

    if (b.allowDuplicate !== true) {
      const dup = await fastify.prisma.hospital.findFirst({
        where: { name: { equals: name, mode: 'insensitive' }, district: { equals: district, mode: 'insensitive' } },
        select: { id: true, name: true, district: true },
      })
      if (dup) return reply.code(409).send({ error: `Looks like a duplicate of "${dup.name}" (${dup.district}). Confirm to add anyway.`, duplicateId: dup.id })
    }

    const year = Number(b.establishedYear)
    const hospital = await fastify.prisma.hospital.create({
      data: {
        name, type, country, district,
        state: str(b.state, 100),
        address: str(b.address, 400),
        contact: str(b.contact, 60),
        whatsapp: str(b.whatsapp, 60),
        email: str(b.email, 200),
        profile: str(b.profile, 2000),
        services: strArr(b.services),
        languages: strArr(b.languages),
        panchakarma: b.panchakarma === true,
        establishedYear: Number.isInteger(year) && year > 1800 && year <= new Date().getFullYear() ? year : null,
        websiteUrl: url(b.websiteUrl),
        instagramUrl: url(b.instagramUrl),
        facebookUrl: url(b.facebookUrl),
        youtubeUrl: url(b.youtubeUrl),
        twitterUrl: url(b.twitterUrl),
        linkedinUrl: url(b.linkedinUrl),
        source: 'admin-from-url',
        sourceUrl: url(b.sourceUrl),
        importedAt: new Date(),
        moderationStatus: 'pending',
      },
      select: { id: true, name: true, moderationStatus: true },
    })
    return reply.code(201).send(hospital)
  })
}

export default adminClinicSave
