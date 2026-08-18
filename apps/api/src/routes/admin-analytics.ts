import type { FastifyPluginAsync } from 'fastify'

export const autoPrefix = '/admin/analytics'

const route: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.requireAdmin)

  // GET /admin/analytics — site-wide aggregates for the admin dashboard.
  // Returns counts, role distribution, time-series, top events.
  fastify.get('/', async () => {
    const now = new Date()
    const d7  = new Date(now.getTime() -  7 * 24 * 60 * 60 * 1000)
    const d30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    const [
      counts,
      usersByRole,
      doctorsByDistrict,
      hospitalsByType,
      signupsLast30,
      eventsLast30,
      topSearches,
      verificationQueue,
      apptsByStatus,
      funnelRows,
    ] = await Promise.all([
      // Headline counts
      Promise.all([
        fastify.prisma.user.count(),
        fastify.prisma.doctor.count(),
        fastify.prisma.hospital.count(),
        fastify.prisma.herb.count(),
        fastify.prisma.appointment.count(),
        fastify.prisma.review.count(),
        fastify.prisma.post.count(),
        fastify.prisma.user.count({ where: { createdAt: { gte: d7 } } }),
        // Formulary catalogue count (2026-08-18) — added after GSC 404 batch 2.1
        // seed brought AyurvedaFormulation rows into use. The model has no
        // moderation state, so this is a total-only count (no pending/approved
        // split like Doctor/Hospital).
        fastify.prisma.ayurvedaFormulation.count(),
      ]).then(([users, doctors, hospitals, herbs, appts, reviews, posts, signups7, formulations]) => ({
        users, doctors, hospitals, herbs, appts, reviews, posts, signups7, formulations,
      })),

      fastify.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      fastify.prisma.doctor.groupBy({ by: ['district'], _count: { _all: true } }),
      fastify.prisma.hospital.groupBy({ by: ['type'], _count: { _all: true } }),

      // 30-day signup time series (per day)
      fastify.prisma.$queryRaw<Array<{ day: Date; count: bigint }>>`
        SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS count
        FROM "User"
        WHERE "createdAt" >= ${d30}
        GROUP BY day
        ORDER BY day ASC`,

      // 30-day events by name
      fastify.prisma.analyticsEvent.groupBy({
        by: ['name'],
        where: { createdAt: { gte: d30 } },
        _count: { _all: true },
      }),

      // Top 10 search terms in the last 30 days
      fastify.prisma.$queryRaw<Array<{ term: string; count: bigint }>>`
        SELECT LOWER(props->>'q') AS term, COUNT(*)::bigint AS count
        FROM "AnalyticsEvent"
        WHERE name = 'search' AND "createdAt" >= ${d30} AND props->>'q' IS NOT NULL AND props->>'q' <> ''
        GROUP BY term
        ORDER BY count DESC
        LIMIT 10`,

      // Verification queue depth (unverified doctors + hospitals)
      Promise.all([
        fastify.prisma.doctor.count({   where: { ccimVerified: false } }),
        fastify.prisma.hospital.count({ where: { ccimVerified: false } }),
      ]).then(([d, h]) => ({ doctors: d, hospitals: h })),

      // Appointments by status (lifetime)
      fastify.prisma.appointment.groupBy({ by: ['status'], _count: { _all: true } }),

      // Conversion funnel — distinct sessions per step over last 30 days.
      // Steps: page_view → search → doctor_view → booking_started → booking_completed.
      // We count distinct sessionId (falls back to userId when session is missing,
      // and 'anon' for fully-anonymous events with no session/user). This isn't a
      // perfectly cohort-strict funnel — same session firing step 4 without step 1
      // is rare in practice — but it gives a useful drop-off picture.
      fastify.prisma.$queryRaw<Array<{ step: string; sessions: bigint }>>`
        SELECT name AS step,
               COUNT(DISTINCT COALESCE("sessionId", "userId", 'anon'))::bigint AS sessions
        FROM "AnalyticsEvent"
        WHERE "createdAt" >= ${d30}
          AND name IN ('page_view', 'search', 'doctor_view', 'booking_started', 'booking_completed')
        GROUP BY name`,
    ])

    // Build the ordered funnel with counts + step-over-step conversion rates.
    const funnelMap = new Map(funnelRows.map((r) => [r.step, Number(r.sessions)]))
    const FUNNEL_STEPS: Array<{ key: string; label: string }> = [
      { key: 'page_view',         label: 'Visited site'           },
      { key: 'search',            label: 'Searched'                },
      { key: 'doctor_view',       label: 'Viewed a doctor profile' },
      { key: 'booking_started',   label: 'Started booking'         },
      { key: 'booking_completed', label: 'Completed booking'       },
    ]
    const funnel = FUNNEL_STEPS.map((s, i, arr) => {
      const sessions = funnelMap.get(s.key) ?? 0
      const prev = i === 0 ? sessions : (funnelMap.get(arr[i - 1].key) ?? 0)
      const conversionFromPrev = i === 0 || prev === 0 ? null : sessions / prev
      const conversionFromTop  = i === 0 || (funnelMap.get(arr[0].key) ?? 0) === 0
        ? null
        : sessions / (funnelMap.get(arr[0].key) ?? 1)
      return { step: s.key, label: s.label, sessions, conversionFromPrev, conversionFromTop }
    })

    return {
      headline: counts,
      verificationQueue,
      usersByRole:        usersByRole.map((r) => ({ role: r.role, count: r._count._all })),
      doctorsByDistrict:  doctorsByDistrict.map((r) => ({ district: r.district, count: r._count._all })).sort((a, b) => b.count - a.count),
      hospitalsByType:    hospitalsByType.map((r) => ({ type: r.type, count: r._count._all })),
      apptsByStatus:      apptsByStatus.map((r) => ({ status: r.status, count: r._count._all })),
      signupsByDay:       signupsLast30.map((r) => ({ day: r.day.toISOString().slice(0, 10), count: Number(r.count) })),
      eventsByName:       eventsLast30.map((r) => ({ name: r.name, count: r._count._all })).sort((a, b) => b.count - a.count),
      topSearches:        topSearches.map((r) => ({ term: r.term, count: Number(r.count) })),
      funnel,
    }
  })

  // ─── GET /admin/analytics/advanced ─────────────────────────────────────
  // Feeds the /admin/analytics-advanced dashboard. Real data from Prisma
  // for anything cheap; explicit zeros + a `_stubbedMetrics` flag for
  // pageview / session / funnel numbers that need event-tracking infra
  // this repo does not yet have. The dashboard is expected to render the
  // stubbed cards in a muted state so it is honestly "ready to integrate".
  //
  // Query param `range` — 'week' (7d) | 'month' (30d) | 'quarter' (90d) |
  // 'year' (365d). Anything else → 30d.
  fastify.get('/advanced', async (request, reply) => {
    const q = request.query as { range?: string }
    const days = q.range === 'week'    ? 7
              : q.range === 'quarter' ? 90
              : q.range === 'year'    ? 365
              : 30
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    const bucket = days <= 30 ? 'day' : days <= 90 ? 'day' : 'week'

    try {
      const [
        userCount, doctorCount, hospitalCount, appointmentCount,
        userSignupsRaw, doctorRegsRaw, apptBookingsRaw,
        apptStatuses,
        cohortsRaw,
      ] = await Promise.all([
        fastify.prisma.user.count(),
        fastify.prisma.doctor.count(),
        fastify.prisma.hospital.count(),
        fastify.prisma.appointment.count(),
        // Time-series — group by day/week bucket. date_trunc keeps the
        // grouping DB-side which is far cheaper than pulling all rows.
        fastify.prisma.$queryRawUnsafe<Array<{ bucket: Date; count: bigint }>>(
          `SELECT date_trunc('${bucket}', "createdAt") AS bucket, COUNT(*)::bigint AS count
             FROM "User" WHERE "createdAt" >= $1
             GROUP BY 1 ORDER BY 1`,
          since,
        ),
        fastify.prisma.$queryRawUnsafe<Array<{ bucket: Date; count: bigint }>>(
          `SELECT date_trunc('${bucket}', "createdAt") AS bucket, COUNT(*)::bigint AS count
             FROM "Doctor" WHERE "createdAt" >= $1
             GROUP BY 1 ORDER BY 1`,
          since,
        ),
        fastify.prisma.$queryRawUnsafe<Array<{ bucket: Date; count: bigint }>>(
          `SELECT date_trunc('${bucket}', "createdAt") AS bucket, COUNT(*)::bigint AS count
             FROM "Appointment" WHERE "createdAt" >= $1
             GROUP BY 1 ORDER BY 1`,
          since,
        ),
        // Consultation completion rate = completed / (completed + total-terminal states).
        fastify.prisma.appointment.groupBy({
          by: ['status'],
          where: { createdAt: { gte: since } },
          _count: { _all: true },
        }),
        // Retention D1/D7/D30 — cohort of users who signed up ≥30d ago,
        // check whether they had any Session or Appointment after +1/+7/+30 days.
        // We use Appointment as the activity signal since Session rows are
        // Better-Auth internal and can be sparse for users who never revisit.
        fastify.prisma.$queryRawUnsafe<Array<{
          cohort_size: bigint
          returned_d1: bigint
          returned_d7: bigint
          returned_d30: bigint
        }>>(
          `WITH cohort AS (
             SELECT id, "createdAt"
               FROM "User"
              WHERE "createdAt" < NOW() - INTERVAL '30 days'
                AND "createdAt" >= NOW() - INTERVAL '120 days'
           ),
           activity AS (
             SELECT c.id,
                    MAX(CASE WHEN a."createdAt" >= c."createdAt" + INTERVAL '1 day'
                              AND a."createdAt" <  c."createdAt" + INTERVAL '2 days' THEN 1 ELSE 0 END) AS d1,
                    MAX(CASE WHEN a."createdAt" >= c."createdAt" + INTERVAL '7 days'
                              AND a."createdAt" <  c."createdAt" + INTERVAL '8 days' THEN 1 ELSE 0 END) AS d7,
                    MAX(CASE WHEN a."createdAt" >= c."createdAt" + INTERVAL '30 days'
                              AND a."createdAt" <  c."createdAt" + INTERVAL '31 days' THEN 1 ELSE 0 END) AS d30
               FROM cohort c
               LEFT JOIN "Appointment" a ON a."userId" = c.id
              GROUP BY c.id
           )
           SELECT COUNT(*)::bigint AS cohort_size,
                  SUM(d1)::bigint  AS returned_d1,
                  SUM(d7)::bigint  AS returned_d7,
                  SUM(d30)::bigint AS returned_d30
             FROM activity`,
        ),
      ])

      const completed  = apptStatuses.find((s) => s.status === 'completed')?._count._all ?? 0
      const totalAppts = apptStatuses.reduce((sum, s) => sum + s._count._all, 0)
      const completionRate = totalAppts > 0 ? completed / totalAppts : 0

      const cohort = cohortsRaw[0]
      const cohortSize = Number(cohort?.cohort_size ?? 0n)
      const retention = cohortSize > 0
        ? {
            day1:  Number(cohort!.returned_d1)  / cohortSize,
            day7:  Number(cohort!.returned_d7)  / cohortSize,
            day30: Number(cohort!.returned_d30) / cohortSize,
          }
        : { day1: 0, day7: 0, day30: 0 }

      const seriesOf = (rows: Array<{ bucket: Date; count: bigint }>) =>
        rows.map((r) => ({ date: r.bucket.toISOString().slice(0, 10), count: Number(r.count) }))

      return {
        range: q.range ?? 'month',
        days,
        headline: {
          users:        userCount,
          doctors:      doctorCount,
          hospitals:    hospitalCount,
          appointments: appointmentCount,
        },
        trends: {
          userSignups:         seriesOf(userSignupsRaw),
          doctorRegistrations: seriesOf(doctorRegsRaw),
          appointmentBookings: seriesOf(apptBookingsRaw),
          // consultation completion rate is a single scalar, not a series;
          // exposed as a one-point series so the UI can render it uniformly.
          consultationCompletion: [{ date: new Date().toISOString().slice(0, 10), rate: completionRate * 100 }],
        },
        completionRate,     // convenience scalar
        retention,          // cohort-based, real
        cohortSize,         // for UI to show sample size
        // ─── Stubbed until an event-tracking / session infrastructure lands.
        // The UI reads _stubbedMetrics.<key> to render cards in a muted state
        // instead of showing zeros as if they were real.
        conversionMetrics: {
          visitToSearch:      0,
          searchToView:       0,
          viewToBooking:      0,
          bookingToCompletion: completionRate,   // this one IS real
        },
        userBehavior: {
          topPages:            [] as Array<{ page: string; views: number }>,
          avgSessionDuration:  0,
          bounceRate:          0,
        },
        _stubbedMetrics: [
          'conversionMetrics.visitToSearch',
          'conversionMetrics.searchToView',
          'conversionMetrics.viewToBooking',
          'userBehavior.topPages',
          'userBehavior.avgSessionDuration',
          'userBehavior.bounceRate',
        ],
      }
    } catch (err) {
      fastify.log.error({ err }, '/admin/analytics/advanced failed')
      return reply.code(500).send({ error: 'analytics query failed', detail: err instanceof Error ? err.message : String(err) })
    }
  })
}

export default route
