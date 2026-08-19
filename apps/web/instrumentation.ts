// Next.js instrumentation hook — runs once per runtime (nodejs / edge).
// This is where @sentry/nextjs expects to load the runtime-specific
// Sentry init file. Do NOT rename or move this file — Next.js discovers
// it by convention at the app root.

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config')
  }
  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config')
  }
}

// Forward React render errors to Sentry (Next.js 15 hook).
export { captureRequestError as onRequestError } from '@sentry/nextjs'
