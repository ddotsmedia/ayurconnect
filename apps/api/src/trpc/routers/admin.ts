// tRPC admin router — parallels the REST admin routes but adds end-to-end
// type safety for the web client. Both layers coexist: REST stays for
// external consumers (mobile, curl, scripts); tRPC serves the admin
// dashboard.

import { z } from 'zod'
import { TRPCError } from '@trpc/server'
import { router, adminProcedure } from '../trpc.js'

// ─── ANALYTICS ────────────────────────────────────────────────────────
const analyticsRouter = router({
  get: adminProcedure
    .input(z.object({ range: z.enum(['7d', '30d', '90d', 'all']).optional() }).optional())
    .query(async ({ ctx }) => {
      // Delegates to the same Prisma queries the REST /admin/analytics
      // handler runs. Kept inline (not re-invoking the Fastify route
      // handler) for simplicity and to avoid the HTTP self-loop.
      const now = new Date()
      const d30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      const [
        userCount, doctorCount, hospitalCount, herbCount, apptCount,
        reviewCount, postCount, signups7,
        signupsByDayRaw,
        usersByRole, doctorsByDistrict, hospitalsByType, apptsByStatus,
        verifDoctors, verifHospitals,
      ] = await Promise.all([
        ctx.prisma.user.count(),
        ctx.prisma.doctor.count(),
        ctx.prisma.hospital.count(),
        ctx.prisma.herb.count(),
        ctx.prisma.appointment.count(),
        ctx.prisma.review.count(),
        ctx.prisma.post.count(),
        ctx.prisma.user.count({ where: { createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } } }),
        ctx.prisma.$queryRaw<Array<{ day: Date; count: bigint }>>`
          SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS count
          FROM "User" WHERE "createdAt" >= ${d30}
          GROUP BY day ORDER BY day ASC`,
        ctx.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
        ctx.prisma.doctor.groupBy({ by: ['district'], _count: { _all: true } }),
        ctx.prisma.hospital.groupBy({ by: ['type'], _count: { _all: true } }),
        ctx.prisma.appointment.groupBy({ by: ['status'], _count: { _all: true } }),
        ctx.prisma.doctor.count({ where: { ccimVerified: false } }),
        ctx.prisma.hospital.count({ where: { ccimVerified: false } }),
      ])
      return {
        headline: { users: userCount, doctors: doctorCount, hospitals: hospitalCount, herbs: herbCount, appts: apptCount, reviews: reviewCount, posts: postCount, signups7 },
        verificationQueue: { doctors: verifDoctors, hospitals: verifHospitals },
        usersByRole:       usersByRole.map((r) => ({ role: r.role, count: r._count._all })),
        doctorsByDistrict: doctorsByDistrict.map((r) => ({ district: r.district, count: r._count._all })).sort((a, b) => b.count - a.count),
        hospitalsByType:   hospitalsByType.map((r) => ({ type: r.type, count: r._count._all })),
        apptsByStatus:     apptsByStatus.map((r) => ({ status: r.status, count: r._count._all })),
        signupsByDay:      signupsByDayRaw.map((r) => ({ day: r.day.toISOString().slice(0, 10), count: Number(r.count) })),
        // Placeholders kept to match the existing REST shape — the funnel /
        // events / searches queries are heavier and can be lifted from
        // admin-analytics.ts if the tRPC path becomes canonical.
        eventsByName: [] as Array<{ name: string; count: number }>,
        topSearches:  [] as Array<{ term: string; count: number }>,
        funnel:       [] as Array<{ step: string; label: string; sessions: number; conversionFromPrev: number | null; conversionFromTop: number | null }>,
      }
    }),
})

// ─── DASHBOARD ────────────────────────────────────────────────────────
const dashboardRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const [statsRow, doctorPending, hospitalPending, postPending, commentPending, reviewPending] = await Promise.all([
      ctx.prisma.$queryRaw<Array<{ users: bigint; doctors: bigint; hospitals: bigint; appts: bigint }>>`
        SELECT
          (SELECT COUNT(*) FROM "User")::bigint AS users,
          (SELECT COUNT(*) FROM "Doctor")::bigint AS doctors,
          (SELECT COUNT(*) FROM "Hospital")::bigint AS hospitals,
          (SELECT COUNT(*) FROM "Appointment")::bigint AS appts`,
      ctx.prisma.doctor.count({ where: { ccimVerified: false } }),
      ctx.prisma.hospital.count({ where: { ccimVerified: false } }),
      // UGC moderation pending counts — see migration 20260902000000_add_ugc_moderation.
      // These feed the "Pending moderation" dashboard KPI card so admins land
      // on the dashboard and see immediately if the queue is non-empty.
      ctx.prisma.post.count({ where: { moderationStatus: 'pending' } }),
      ctx.prisma.comment.count({ where: { moderationStatus: 'pending' } }),
      ctx.prisma.review.count({ where: { moderationStatus: 'pending' } }),
    ])
    const row = statsRow[0]
    return {
      todayMetrics: {
        users:        row ? Number(row.users)     : 0,
        doctors:      row ? Number(row.doctors)   : 0,
        hospitals:    row ? Number(row.hospitals) : 0,
        appointments: row ? Number(row.appts)     : 0,
      },
      recentActivity: {
        doctors:   { pending: doctorPending,   needsInfo: 0, flagged: 0, total: doctorPending },
        hospitals: { pending: hospitalPending, needsInfo: 0, flagged: 0, total: hospitalPending },
      },
      moderationQueue: {
        posts:    postPending,
        comments: commentPending,
        reviews:  reviewPending,
        total:    postPending + commentPending + reviewPending,
      },
    }
  }),
})

// ─── VERIFY QUEUE ─────────────────────────────────────────────────────
const RESOURCE = z.enum(['doctor', 'hospital'])
const QUEUE_STATUS = z.enum(['pending', 'needs-info', 'flagged', 'approved', 'declined', 'all'])

const verifyRouter = router({
  list: adminProcedure
    .input(z.object({ resource: RESOURCE, status: QUEUE_STATUS, q: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      // Filter aligned with REST /_admin/queue (hospitals.ts:172, doctors.ts
      // parallel) and the moderation-flow lib — moderationStatus is the
      // workflow source of truth ('pending' by DB default, updated by
      // moderateRecord() on approve/decline/flag/needs-info/reset).
      //
      // Bug fix 2026-09-01: previously this filtered on ccimVerified only,
      // which (a) buckets declined rows into 'pending' since both have
      // ccimVerified=false, and (b) with createdAt ASC + take 100 pushes
      // newer registrations off the visible window. Also (c) returned
      // everything for needs-info/flagged/declined tabs (no filter set).
      // Pending gets a belt-and-braces AND on ccimVerified=false too so
      // that legacy tRPC approve/reject calls (which only flip
      // ccimVerified) still drop the row from pending until a follow-up
      // migrates those mutations to moderateRecord.
      const where: Record<string, unknown> = {}
      if (input.status === 'pending') {
        where.moderationStatus = 'pending'
        where.ccimVerified     = false
      } else if (input.status === 'approved') {
        where.ccimVerified = true
      } else if (input.status !== 'all') {
        // 'needs-info' | 'flagged' | 'declined' — all map 1:1 to moderationStatus.
        where.moderationStatus = input.status
      }
      if (input.q) {
        where.OR = [
          { name:     { contains: input.q, mode: 'insensitive' } },
          { district: { contains: input.q, mode: 'insensitive' } },
        ]
      }
      if (input.resource === 'doctor') {
        const doctors = await ctx.prisma.doctor.findMany({ where, take: 100, orderBy: { createdAt: 'asc' } })
        return { resource: 'doctor' as const, doctors }
      }
      const hospitals = await ctx.prisma.hospital.findMany({ where, take: 100, orderBy: { createdAt: 'asc' } })
      return { resource: 'hospital' as const, hospitals }
    }),

  approve: adminProcedure
    .input(z.object({ resource: RESOURCE, id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // 2026-09-23: approve now writes both ccimVerified AND moderationStatus.
      // Previously we only flipped ccimVerified, leaving moderationStatus stuck
      // at the 'pending' default. Fine while public /doctors filtered on
      // ccimVerified alone, but the migration 20260923… backfills existing
      // approved rows and the public list now filters on moderationStatus.
      // Also clears any prior decline reason so a re-approved row doesn't
      // keep stale text.
      if (input.resource === 'doctor') {
        const updated = await ctx.prisma.doctor.update({
          where: { id: input.id },
          data: { ccimVerified: true, moderationStatus: 'approved', moderationReason: null },
        })
        return { ok: true, id: updated.id }
      }
      const updated = await ctx.prisma.hospital.update({
        where: { id: input.id },
        data: { ccimVerified: true, moderationStatus: 'approved', moderationReason: null },
      })
      return { ok: true, id: updated.id }
    }),

  reject: adminProcedure
    .input(z.object({ resource: RESOURCE, id: z.string().min(1), reason: z.string().min(10).max(1000) }))
    .mutation(async ({ ctx, input }) => {
      // "reject" mirrors the REST /decline path — flip ccimVerified false,
      // record the admin-supplied reason on moderationReason, AND set
      // moderationStatus='declined'. All three needed so the row leaves the
      // pending queue AND stays out of the public /doctors list, which now
      // filters on moderationStatus='approved' (2026-09-23 fix).
      //
      // 2026-09-01: was writing to a non-existent field 'moderationNote'
      // (singular, no such column) with an `as never` cast that masked
      // the type error; Prisma threw at runtime. Fixed to moderationReason.
      // 2026-09-23: closed the moderationStatus='declined' follow-up flagged
      // in commit 2e0679b — resolves the belt-and-braces note in verify.list.
      if (input.resource === 'doctor') {
        const updated = await ctx.prisma.doctor.update({
          where: { id: input.id },
          data: { ccimVerified: false, moderationStatus: 'declined', moderationReason: input.reason.slice(0, 1000) },
        }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })
        return { ok: true, id: updated.id }
      }
      const updated = await ctx.prisma.hospital.update({
        where: { id: input.id },
        data: { ccimVerified: false, moderationStatus: 'declined', moderationReason: input.reason.slice(0, 1000) },
      }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })
      return { ok: true, id: updated.id }
    }),
})

// ─── FORUM MODERATION (Post + Comment) ───────────────────────────────
// Wired to /admin/forum React page. REST fallbacks live in admin-forum.ts.
// approve / reject write the two moderation columns added by migration
// 20260902000000_add_ugc_moderation. On approve, a fresh notification is
// created for the post author (comment approved) or nothing (post approved
// — the author already knows they submitted it, no ping needed).
//
// Notification DB row is created directly via ctx.prisma; the SSE fan-out
// helper in notify.ts takes a fastify instance which tRPC doesn't expose,
// so subscribers pick up the row on their next SSE tick or fetch. Small
// UX gap, not a correctness gap.
const REASON = z.string().min(10, 'Reason must be at least 10 characters').max(1000)

const forumModerationRouter = router({
  approvePost: adminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const post = await ctx.prisma.post.update({
        where: { id: input.id },
        data:  { moderationStatus: 'approved', moderationReason: null },
      }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })
      return { ok: true, id: post.id }
    }),

  rejectPost: adminProcedure
    .input(z.object({ id: z.string().min(1), reason: REASON }))
    .mutation(async ({ ctx, input }) => {
      const post = await ctx.prisma.post.update({
        where: { id: input.id },
        data:  { moderationStatus: 'rejected', moderationReason: input.reason.slice(0, 1000) },
      }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })
      return { ok: true, id: post.id }
    }),

  approveComment: adminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const c = await ctx.prisma.comment.update({
        where: { id: input.id },
        data:  { moderationStatus: 'approved', moderationReason: null },
        include: { user: { select: { name: true } }, post: { select: { id: true, title: true, userId: true } } },
      }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })

      // Fire the "someone replied to your post" notification now — the
      // reply is finally public. Skip if the commenter replied to their
      // own post. Best-effort; a notification failure never blocks approval.
      if (c.post.userId !== c.userId) {
        void ctx.prisma.notification.create({
          data: {
            userId: c.post.userId,
            type:   'forum-reply',
            title:  `${c.user?.name ?? 'Someone'} replied to your post`,
            body:   `On "${c.post.title}": ${c.content.slice(0, 140)}`,
            link:   `/forum/${c.post.id}`,
          },
        }).catch(() => null)
      }
      return { ok: true, id: c.id }
    }),

  rejectComment: adminProcedure
    .input(z.object({ id: z.string().min(1), reason: REASON }))
    .mutation(async ({ ctx, input }) => {
      const c = await ctx.prisma.comment.update({
        where: { id: input.id },
        data:  { moderationStatus: 'rejected', moderationReason: input.reason.slice(0, 1000) },
      }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })
      return { ok: true, id: c.id }
    }),
})

// ─── REVIEW MODERATION ────────────────────────────────────────────────
// Wired to /admin/reviews React page. Extra care: approving a review flips
// it into public visibility AND into the doctor/hospital's star-average.
// See migration 20260902000000_add_ugc_moderation for the 14 aggregate
// call sites that filter moderationStatus='approved'.
const reviewModerationRouter = router({
  approve: adminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const review = await ctx.prisma.review.update({
        where: { id: input.id },
        data:  { moderationStatus: 'approved', moderationReason: null },
        include: {
          doctor:   { select: { id: true, name: true } },
          hospital: { select: { id: true, name: true } },
        },
      }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })

      // review-received notification (moved from reviews.ts POST /) — fires
      // once the review is public so the doctor/hospital owner doesn't get
      // a ping for a review that might still get rejected. Owner lookup
      // matches reviews.ts:81/94 pattern (User has doctorId/hospitalId
      // back-refs; Doctor/Hospital don't have a direct user relation).
      try {
        if (review.doctorId && review.doctor) {
          const owner = await ctx.prisma.user.findFirst({ where: { doctorId: review.doctorId }, select: { id: true } })
          if (owner) {
            void ctx.prisma.notification.create({
              data: {
                userId: owner.id,
                type:   'review-received',
                title:  `New ${review.rating}★ review on your profile`,
                body:   review.comment ? review.comment.slice(0, 140) : 'A patient left a star rating.',
                link:   `/doctors/${review.doctor.id}`,
              },
            }).catch(() => null)
          }
        }
        if (review.hospitalId && review.hospital) {
          const owner = await ctx.prisma.user.findFirst({ where: { hospitalId: review.hospitalId }, select: { id: true } })
          if (owner) {
            void ctx.prisma.notification.create({
              data: {
                userId: owner.id,
                type:   'review-received',
                title:  `New ${review.rating}★ review for ${review.hospital.name}`,
                body:   review.comment ? review.comment.slice(0, 140) : 'A patient left a star rating.',
                link:   `/hospitals/${review.hospital.id}`,
              },
            }).catch(() => null)
          }
        }
      } catch { /* notification is best-effort */ }

      return { ok: true, id: review.id }
    }),

  reject: adminProcedure
    .input(z.object({ id: z.string().min(1), reason: REASON }))
    .mutation(async ({ ctx, input }) => {
      const review = await ctx.prisma.review.update({
        where: { id: input.id },
        data:  { moderationStatus: 'rejected', moderationReason: input.reason.slice(0, 1000) },
      }).catch((err: unknown) => { throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }) })
      return { ok: true, id: review.id }
    }),
})

// ─── SETTINGS ─────────────────────────────────────────────────────────
const SETTING_KEY = z.string().min(1).max(100)
const SETTING_VAL = z.string().max(2000)

const settingsRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const rows = await ctx.prisma.siteSetting.findMany()
    const values: Record<string, string> = {}
    for (const r of rows) values[r.key] = r.value ?? ''
    return values
  }),

  updateOne: adminProcedure
    .input(z.object({ key: SETTING_KEY, value: SETTING_VAL }))
    .mutation(async ({ ctx, input }) => {
      const row = await ctx.prisma.siteSetting.upsert({
        where:  { key: input.key },
        create: { key: input.key, value: input.value },
        update: { value: input.value },
      })
      return { ok: true, key: row.key }
    }),

  updateMany: adminProcedure
    .input(z.object({ values: z.record(SETTING_KEY, SETTING_VAL) }))
    .mutation(async ({ ctx, input }) => {
      const entries = Object.entries(input.values) as Array<[string, string]>
      const results = await Promise.all(
        entries.map(([key, value]) =>
          ctx.prisma.siteSetting.upsert({
            where:  { key },
            create: { key, value },
            update: { value },
          }),
        ),
      )
      return { ok: true, updated: results.length }
    }),
})

// ─── ROOT ADMIN ROUTER ────────────────────────────────────────────────
export const adminRouter = router({
  analytics:        analyticsRouter,
  dashboard:        dashboardRouter,
  verify:           verifyRouter,
  settings:         settingsRouter,
  forumModeration:  forumModerationRouter,
  reviewModeration: reviewModerationRouter,
})
