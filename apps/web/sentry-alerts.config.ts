/**
 * Sentry Alert Configuration for HTTP Error Monitoring
 *
 * Alerts fire when:
 * - 404 errors spike > 5 new URLs/day
 * - 400 errors spike (bad requests, validation failures)
 * - 522 errors (timeout/timeout-related issues)
 *
 * Alert destinations: Email, Slack (if connected), PagerDuty
 */

export const HTTP_ERROR_ALERTS = {
  // 404 Not Found errors
  '404_spike': {
    name: '404 Error Spike Detection',
    description: 'Alert when 5+ new 404 errors detected in 24h',
    threshold: 5,
    window: '24h',
    severity: 'warning',
    channels: ['email', 'slack'],
    actionItems: [
      'Check Google Search Console for dead backlinks',
      'Review recent URL structure changes',
      'Create 301 redirects for legacy URLs',
      'Update sitemaps',
    ],
  },

  // 400 Bad Request errors
  '400_spike': {
    name: '400 Bad Request Spike',
    description: 'Alert when 8+ new 400 errors in 24h (validation, malformed requests)',
    threshold: 8,
    window: '24h',
    severity: 'warning',
    channels: ['email'],
    actionItems: [
      'Check request payload validation',
      'Review form submission patterns',
      'Check for missing required fields',
      'Verify API contract compliance',
    ],
  },

  // 522 Connection Timeout errors
  '522_timeout': {
    name: '522 Timeout Error Alert',
    description: 'Alert on any 522 timeout errors (indicates backend/API slowness)',
    threshold: 1, // Alert on first timeout
    window: '1h',
    severity: 'high',
    channels: ['email', 'slack', 'pagerduty'],
    actionItems: [
      'Check backend API health (port 4100)',
      'Check database connection pool (PostgreSQL 5435)',
      'Review slow query logs',
      'Check memory/CPU on VPS (194.164.151.202)',
      'Restart PM2 if needed: pm2 restart ayurconnect',
    ],
  },

  // Redirect health check
  'redirect_chain': {
    name: 'Redirect Chain Detection',
    description: 'Alert if redirect chains detected (301 → 301 → 200)',
    threshold: 1,
    severity: 'warning',
    channels: ['email'],
    actionItems: [
      'Review next.config.mjs redirects array',
      'Consolidate multi-step redirects to direct target',
      'Test with curl -I <url>',
    ],
  },
}

/**
 * Query to fetch new 404 errors from last 24h for Sentry
 * Use in Sentry > Alerts > Create Alert Rule
 */
export const SENTRY_QUERY_404_SPIKE = `
event.type:error
  AND tags.http_status:404
  AND timestamp:>=-24h
  GROUP BY tags.http_url
  HAVING(count()) == 1
`

/**
 * Query to fetch new 400 errors from last 24h
 */
export const SENTRY_QUERY_400_SPIKE = `
event.type:error
  AND tags.http_status:400
  AND timestamp:>=-24h
  GROUP BY tags.http_url
  HAVING(count()) == 1
`

/**
 * Query to fetch any 522 timeout errors
 */
export const SENTRY_QUERY_522_TIMEOUT = `
event.type:error
  AND tags.http_status:522
  AND timestamp:>=-1h
`

/**
 * Slack notification template for error spikes
 */
export const SLACK_ALERT_TEMPLATE = {
  '404_spike': {
    color: '#ffa500', // orange
    title: '🚨 404 Error Spike Detected',
    fields: [
      { title: 'Threshold', value: '5 new URLs/24h', short: true },
      { title: 'Window', value: '24 hours', short: true },
      { title: 'Action', value: 'Check GSC report + create 301 redirects', short: false },
    ],
  },
  '400_spike': {
    color: '#ff9999', // light red
    title: '⚠️ 400 Bad Request Spike',
    fields: [
      { title: 'Threshold', value: '8 new errors/24h', short: true },
      { title: 'Likely Cause', value: 'Validation failures or malformed requests', short: false },
    ],
  },
  '522_timeout': {
    color: '#ff0000', // red
    title: '🔴 522 Timeout Alert',
    fields: [
      { title: 'Severity', value: 'High - Backend Issue', short: true },
      { title: 'First Action', value: 'Check API health on port 4100', short: false },
    ],
  },
}
