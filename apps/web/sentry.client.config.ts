// Sentry client-side (browser) config. Loaded automatically by Next.js
// when withSentryConfig wraps next.config.mjs. DO NOT add manual init
// calls elsewhere — this file's top-level code IS the initialization.
//
// Env vars:
//   NEXT_PUBLIC_SENTRY_DSN         — DSN; if unset, SDK no-ops (no events sent, no perf cost)
//   NEXT_PUBLIC_SENTRY_ENVIRONMENT — 'production' | 'development' etc.; falls through to NODE_ENV
//   NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE — 0.0–1.0 (default 0.1 in prod, 1.0 in dev)
//   NEXT_PUBLIC_SENTRY_REPLAY_SAMPLE_RATE — 0.0–1.0 (default 0.1) session replay sampling
//
// Session replay masks all text by default; the doctor/patient content on
// this platform includes PII/PHI-adjacent data (contact info, medical
// context). Leaving maskAllText=true is a deliberate privacy choice —
// override per-element with a data-sentry-mask attribute if a section is
// genuinely public and would help debugging.

import * as Sentry from '@sentry/nextjs'

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
const isDev = process.env.NODE_ENV !== 'production'

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'production',
    tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? (isDev ? 1.0 : 0.1)),
    replaysSessionSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_REPLAY_SAMPLE_RATE ?? 0.1),
    replaysOnErrorSampleRate: 1.0, // always record when an error happens
    debug: false, // set true for local Sentry debugging only
    integrations: [
      Sentry.replayIntegration({
        maskAllText: true,       // PII/PHI-safe default
        blockAllMedia: true,
      }),
      Sentry.browserTracingIntegration(),
    ],
    // Drop noisy classes of error that aren't actionable.
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'Network request failed',
      /^AbortError:/,
      /^ChunkLoadError:/,       // stale bundles after deploy — user gets a fresh reload
    ],
  })
}
