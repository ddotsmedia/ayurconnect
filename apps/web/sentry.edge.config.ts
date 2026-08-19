// Sentry edge-runtime config for Next.js middleware + edge route handlers.
// This app doesn't currently use the edge runtime (no `runtime = 'edge'`
// declarations in the routes), but the config is required by
// @sentry/nextjs — its absence is a build-time warning.
//
// Env vars: same as sentry.server.config.ts.

import * as Sentry from '@sentry/nextjs'

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'production',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
    debug: false,
  })
}
