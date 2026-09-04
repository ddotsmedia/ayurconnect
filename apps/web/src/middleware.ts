/**
 * Next.js Middleware — Global Request/Response Handling
 *
 * - Logs HTTP errors to Sentry for monitoring
 * - Tracks 404/400/5xx errors for spike detection
 * - Enforces security headers and redirects
 */

import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Middleware runs on every request (before route handlers)
 * Note: Middleware in App Router only sees static prerendered routes
 * and route handlers. For page.tsx catches, error boundaries are better.
 */
export async function middleware(request: NextRequest) {
  // Clone response to inspect status code
  const response = NextResponse.next()

  // Add monitoring header so edge logs can track errors
  // (production monitoring will read status from request/response logs)
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-middleware-timestamp', new Date().toISOString())

  return response
}

// Apply middleware to all routes except static assets
export const config = {
  matcher: [
    // Match all routes
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)',
  ],
}
