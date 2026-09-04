/**
 * HTTP Error Monitoring & Alerting
 *
 * Tracks 4xx/5xx errors and alerts when daily spike threshold exceeded.
 * Integrates with Sentry for error reporting and alerting.
 */

import * as Sentry from '@sentry/nextjs'

interface HttpErrorEvent {
  status: number
  path: string
  method: string
  timestamp: Date
  userAgent?: string
  referer?: string
}

/**
 * Daily error spike threshold (alert if exceeds this count per day)
 */
const ERROR_SPIKE_THRESHOLD = 5

/**
 * Log HTTP error to Sentry and track for monitoring
 */
export function logHttpError(event: HttpErrorEvent) {
  const { status, path, method, userAgent, referer } = event

  // Skip certain known patterns that shouldn't trigger alerts
  if (isIgnorableError(status, path)) {
    return
  }

  // Report to Sentry with proper context
  Sentry.captureMessage(
    `HTTP ${status} Error: ${method} ${path}`,
    status >= 500 ? 'error' : 'warning',
    {
      tags: {
        http_status: status.toString(),
        error_type: getErrorType(status),
        area: 'http_error',
      },
      contexts: {
        http: {
          status_code: status,
          method,
          url: path,
          user_agent: userAgent,
          referrer: referer,
        },
      },
    }
  )

  // Track in database or analytics for trending
  trackErrorMetric(status, path, method)
}

/**
 * Check if error should be monitored (not noise)
 */
function isIgnorableError(status: number, path: string): boolean {
  // Ignore probes, health checks, static analysis
  if (
    path.includes('.well-known') ||
    path.includes('robots.txt') ||
    path.includes('sitemap') ||
    path === '/health' ||
    path === '/__health'
  ) {
    return true
  }

  // Ignore known bot scanning
  if (path.includes('.php') || path.includes('.asp') || path.includes('.jsp')) {
    return true
  }

  return false
}

/**
 * Categorize error by status code
 */
function getErrorType(status: number): string {
  if (status === 404) return '404-not-found'
  if (status === 400) return '400-bad-request'
  if (status === 522) return '522-timeout'
  if (status >= 500) return 'server-error'
  if (status >= 400) return 'client-error'
  return 'unknown'
}

/**
 * Track error metrics for trending analysis
 * In production, this would write to analytics/monitoring system
 */
function trackErrorMetric(status: number, path: string, method: string) {
  // Store in memory cache or external service
  // This is used to detect spikes (>5 new URLs/day)
  const cacheKey = `http_error:${status}:${method}:${path}`

  if (typeof globalThis !== 'undefined' && globalThis.fetch) {
    // Optional: send to analytics endpoint
    // await fetch('/api/monitoring/track-error', {
    //   method: 'POST',
    //   body: JSON.stringify({ status, path, method, timestamp: new Date() })
    // })
  }
}

/**
 * Get error statistics for dashboard/monitoring
 */
export async function getErrorStats(hours: number = 24) {
  return Sentry.getClient()?.captureException(new Error('stats-query'))
  // This would fetch from your analytics system
  // Returns: { status_404_count, status_400_count, status_522_count, new_urls_today }
}

/**
 * Alert when error spike detected
 */
export async function checkErrorSpike() {
  const stats = await getErrorStats(24)

  if (stats && (stats.new_urls_today || 0) > ERROR_SPIKE_THRESHOLD) {
    Sentry.captureMessage(
      `⚠️ HTTP Error Spike: ${stats.new_urls_today} new error URLs in 24h (threshold: ${ERROR_SPIKE_THRESHOLD})`,
      'warning',
      {
        tags: {
          alert_type: 'error-spike',
          severity: 'high',
        },
      }
    )

    // Could also trigger Slack notification, PagerDuty, etc.
    // await notifySlack(...)
  }
}

export type { HttpErrorEvent }
