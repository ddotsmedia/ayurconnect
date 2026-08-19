'use client'

// Admin-scoped error boundary. Catches unhandled render errors within any
// /admin/* page and forwards them to Sentry (if configured). Renders a
// simple fallback with a Try again button that re-runs the failed render
// via Next.js' reset() callback.
//
// This is a leaf-level boundary — it only catches errors from admin/*
// routes, not the whole app. Root-level errors are handled by app/error.tsx
// (if present) or Next.js' default error page.

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import Link from 'next/link'

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Sentry no-ops when SENTRY_DSN isn't set — safe to call
    // unconditionally. `digest` is Next.js' server-side error ID that
    // shows up in server logs; passing it as a tag makes it easier to
    // cross-reference Sentry events with pm2 log lines.
    Sentry.captureException(error, {
      tags: { area: 'admin', digest: error.digest ?? 'none' },
    })
  }, [error])

  return (
    <div className="min-h-[50vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-red-200 rounded-card shadow-card p-6 text-center">
        <p className="text-[10px] uppercase tracking-wider text-red-600 font-semibold">Admin</p>
        <h1 className="font-serif text-xl md:text-2xl text-ink mt-2">Something went wrong</h1>
        <p className="text-sm text-muted mt-2">
          The error has been reported. You can retry the failed action or head back to the admin dashboard.
        </p>
        {error.digest && (
          <p className="text-[11px] text-gray-500 mt-3 font-mono">Error ref: {error.digest}</p>
        )}
        <div className="mt-5 flex items-center justify-center gap-2">
          <button
            onClick={reset}
            className="px-4 py-2 bg-kerala-700 text-white rounded-md font-semibold text-sm hover:bg-kerala-800"
          >
            Try again
          </button>
          <Link
            href="/admin"
            className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-md font-semibold text-sm hover:border-kerala-300"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}
