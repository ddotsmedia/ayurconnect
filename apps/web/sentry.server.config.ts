// Sentry server-side (Node runtime) config for Next.js server components
// and route handlers. Loaded automatically via instrumentation.ts.
//
// This is SEPARATE from apps/api/src/plugins/error-logger.ts (which handles
// the Fastify API's own errors on port 4100). This file only covers Next's
// server-rendered pages and route handlers on port 3100.
//
// Env vars:
//   SENTRY_DSN or NEXT_PUBLIC_SENTRY_DSN — DSN (SENTRY_DSN preferred server-side)
//   SENTRY_ENVIRONMENT or NODE_ENV
//   SENTRY_TRACES_SAMPLE_RATE — 0.0–1.0 (default 0.1)

import * as Sentry from '@sentry/nextjs'

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN
const isDev = process.env.NODE_ENV !== 'production'

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'production',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? (isDev ? 1.0 : 0.1)),
    debug: false,
  })
}
