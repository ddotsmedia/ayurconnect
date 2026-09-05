/**
 * Crawlability Analyzer — Ayurconnect Diagnostic v1
 *
 * Diagnoses why pages return status=0 (uncrawlable)
 *
 * Common causes:
 * - JavaScript rendering delay (page needs client-side JS to render)
 * - Blocked by robots.txt (explicitly disallowed)
 * - Authentication required (login wall blocks crawlers)
 * - Timeout during crawl (server too slow, connection reset)
 * - Geofencing/regional blocking (IP-based access control)
 * - Dynamic import failure (module loading error)
 * - Server error (500, 503, etc. but masked as 0)
 * - Network unreachable (DNS, connection refused)
 * - Invalid URL/redirect loop
 */

/**
 * Result of a crawlability test
 */
export interface CrawlabilityTest {
  url: string
  statusCode: number | 0
  statusName: string
  httpStatus?: number
  isSSR: boolean
  requiresAuth: boolean
  blockedByRobots: boolean
  isTimeout: boolean
  isDynamic: boolean
  pageType?: string
  rootCause?: string
  severity: 'critical' | 'warning' | 'info'
  recommendation?: string
  testResults?: {
    curllStatus?: number
    javascriptRequired?: boolean
    redirectChain?: string[]
    errorMessage?: string
    responseTime?: number
  }
}

/**
 * Audit report grouping pages by root cause
 */
export interface CrawlabilityAudit {
  url: string
  urlPattern: string // /doctors/*, /articles/*, etc.
  statusCode: 0
  lastCrawled?: Date
  estimatedCause: string
  priority: 'high' | 'medium' | 'low'
  testsPassed: string[]
  testsFailed: string[]
  nextSteps: string[]
}

// ─── URL Pattern Detection ────────────────────────────────────────────

/**
 * Detect URL pattern from path
 * Returns category for grouping similar URLs
 */
export function detectUrlPattern(url: string): string {
  const path = url.startsWith('http') ? new URL(url).pathname : url

  // Doctor profiles
  if (path.match(/^\/doctors\/[a-z0-9-]+\/?$/)) return '/doctors/[id]'
  if (path.match(/^\/doctors\/.*\/(card|details|reviews)/)) return '/doctors/[id]/subpage'
  if (path.match(/^\/doctors\/(location|specialization|colleges)/)) return '/doctors/directory'

  // Hospital pages
  if (path.match(/^\/hospitals\/[a-z0-9-]+\/?$/)) return '/hospitals/[slug]'
  if (path.match(/^\/hospitals\/(location|specialization)/)) return '/hospitals/directory'

  // Articles
  if (path.match(/^\/articles\/[a-z0-9-]+\/?$/)) return '/articles/[id]'
  if (path.match(/^\/articles\/category\//)) return '/articles/category/[slug]'

  // Content pages
  if (path.match(/^\/learn\/notes\//)) return '/learn/notes/[slug]'
  if (path.match(/^\/conditions\//)) return '/conditions/[slug]'
  if (path.match(/^\/ayurveda\//)) return '/ayurveda/[specialty]'

  // Admin/Protected
  if (path.startsWith('/admin/')) return '/admin/*'
  if (path.startsWith('/dashboard/')) return '/dashboard/*'

  // Auth pages
  if (path.match(/^\/(sign-in|register|login)/)) return '/auth/*'

  // API routes
  if (path.startsWith('/api/')) return '/api/*'

  // Dynamic/System
  if (path.startsWith('/__')) return '/__*'

  return 'other'
}

/**
 * Check if URL path looks like it requires authentication
 */
export function isLikelyAuthRequired(url: string): boolean {
  const path = url.toLowerCase()
  return (
    path.includes('/admin') ||
    path.includes('/dashboard') ||
    path.includes('/account') ||
    path.includes('/profile') ||
    path.includes('/settings') ||
    path.includes('/patient') ||
    path.includes('/clinic-portal') ||
    path.includes('/private')
  )
}

/**
 * Check if URL path looks like it requires JavaScript rendering
 */
export function isLikelyDynamic(url: string): boolean {
  const path = url.toLowerCase()
  return (
    path.includes('/search') ||
    path.includes('/filter') ||
    path.includes('/sort') ||
    path.includes('/[') || // Dynamic route parameter
    path.includes('?') // Query parameters
  )
}

// ─── Crawlability Analysis ────────────────────────────────────────────

/**
 * Analyze why a page returned status=0
 */
export function analyzeCrawlability(
  url: string,
  metadata?: {
    lastCrawled?: Date
    lastHttpStatus?: number
    errorMessage?: string
    responseTime?: number
  },
): CrawlabilityTest {
  const pattern = detectUrlPattern(url)
  const requiresAuth = isLikelyAuthRequired(url)
  const isDynamic = isLikelyDynamic(url)

  let rootCause = 'Unknown'
  let severity: CrawlabilityTest['severity'] = 'warning'
  let recommendation = 'Run diagnostic tests'

  // Heuristic-based diagnosis
  if (requiresAuth) {
    rootCause = 'Authentication Required'
    severity = 'critical'
    recommendation = 'Consider allowing Google with service account or removing from public crawl'
  } else if (isDynamic && metadata?.responseTime && metadata.responseTime > 3000) {
    rootCause = 'JavaScript Rendering Delay (>3s)'
    severity = 'warning'
    recommendation = 'Enable SSR or increase crawl timeout'
  } else if (pattern.includes('/api/')) {
    rootCause = 'API Route (Not Intended for Crawl)'
    severity = 'info'
    recommendation = 'Add to robots.txt Disallow'
  } else if (pattern.includes('/__')) {
    rootCause = 'System Route (Internal)'
    severity = 'info'
    recommendation = 'Already blocked in robots.txt (expected)'
  } else if (metadata?.errorMessage?.includes('timeout')) {
    rootCause = 'Connection Timeout'
    severity = 'warning'
    recommendation = 'Check server performance, increase timeout'
  } else if (metadata?.errorMessage?.includes('ERR_')) {
    rootCause = 'Network Error'
    severity = 'critical'
    recommendation = 'Check server connectivity'
  } else {
    rootCause = 'Likely JavaScript Rendering Issue'
    severity = 'warning'
    recommendation = 'Check if page requires client-side JS to render'
  }

  return {
    url,
    statusCode: 0,
    statusName: 'Uncrawlable (status=0)',
    isSSR: false, // Assume dynamic unless proven SSR
    requiresAuth,
    blockedByRobots: false, // Would be blocked, not status=0
    isTimeout: metadata?.errorMessage?.includes('timeout') ?? false,
    isDynamic,
    pageType: pattern,
    rootCause,
    severity,
    recommendation,
    testResults: {
      javascriptRequired: isDynamic && !requiresAuth,
      errorMessage: metadata?.errorMessage,
      responseTime: metadata?.responseTime,
    },
  }
}

/**
 * Batch analyze crawlability for multiple URLs
 */
export function analyzeMultipleCrawlability(
  urls: string[],
  metadata?: Record<string, any>,
): CrawlabilityTest[] {
  return urls.map((url) => analyzeCrawlability(url, metadata?.[url]))
}

// ─── Grouping & Summary ───────────────────────────────────────────────

/**
 * Group uncrawlable URLs by pattern
 */
export function groupByPattern(urls: string[]): Map<string, string[]> {
  const grouped = new Map<string, string[]>()

  for (const url of urls) {
    const pattern = detectUrlPattern(url)
    if (!grouped.has(pattern)) {
      grouped.set(pattern, [])
    }
    grouped.get(pattern)!.push(url)
  }

  return grouped
}

/**
 * Group by root cause (requires analysis first)
 */
export function groupByCause(
  tests: CrawlabilityTest[],
): Map<string, CrawlabilityTest[]> {
  const grouped = new Map<string, CrawlabilityTest[]>()

  for (const test of tests) {
    const cause = test.rootCause || 'Unknown'
    if (!grouped.has(cause)) {
      grouped.set(cause, [])
    }
    grouped.get(cause)!.push(test)
  }

  return grouped
}

/**
 * Get summary statistics
 */
export function getCrawlabilitySummary(tests: CrawlabilityTest[]) {
  const total = tests.length
  const byPattern = groupByPattern(tests.map((t) => t.url))
  const byCause = groupByCause(tests)

  const critical = tests.filter((t) => t.severity === 'critical').length
  const warning = tests.filter((t) => t.severity === 'warning').length
  const info = tests.filter((t) => t.severity === 'info').length

  return {
    total,
    byPattern: Object.fromEntries(
      Array.from(byPattern.entries()).map(([pattern, urls]) => [pattern, urls.length]),
    ),
    byCause: Object.fromEntries(
      Array.from(byCause.entries()).map(([cause, tests]) => [cause, tests.length]),
    ),
    severity: {
      critical,
      warning,
      info,
    },
    percentage: {
      critical: ((critical / total) * 100).toFixed(1),
      warning: ((warning / total) * 100).toFixed(1),
      info: ((info / total) * 100).toFixed(1),
    },
  }
}

// ─── CSV Export & Reporting ───────────────────────────────────────────

/**
 * Generate diagnostic CSV report
 */
export function generateCrawlabilityCSV(tests: CrawlabilityTest[]): string {
  const header =
    'URL,Pattern,Root Cause,Severity,IsAuth,IsDynamic,Recommendation,Next Steps\n'

  const rows = tests.map((t) => {
    const nextSteps =
      t.severity === 'critical'
        ? 'Urgent: Requires manual investigation'
        : 'Run curl test + check server logs'

    return [
      t.url,
      t.pageType || 'unknown',
      t.rootCause,
      t.severity,
      t.requiresAuth ? 'Yes' : 'No',
      t.isDynamic ? 'Yes' : 'No',
      `"${t.recommendation}"`,
      `"${nextSteps}"`,
    ]
      .map((v) => (typeof v === 'string' && v.includes(',') ? `"${v}"` : v))
      .join(',')
  })

  return header + rows.join('\n')
}

/**
 * Generate prioritized action list
 */
export function generateActionList(tests: CrawlabilityTest[]): string {
  const byCause = groupByCause(tests)
  const byPattern = groupByPattern(tests.map((t) => t.url))

  let report = '# Uncrawlable Pages - Action Plan\n\n'

  // By severity
  report += '## Critical Issues\n'
  const criticalTests = tests.filter((t) => t.severity === 'critical')
  for (const test of criticalTests) {
    report += `- ${test.url}\n  Cause: ${test.rootCause}\n  Action: ${test.recommendation}\n`
  }

  report += '\n## By Pattern\n'
  for (const [pattern, urls] of byPattern) {
    report += `\n### ${pattern} (${urls.length} pages)\n`
    const patternTests = tests.filter((t) => t.pageType === pattern)
    const primaryCause = patternTests[0]?.rootCause || 'Unknown'
    report += `Primary Cause: ${primaryCause}\n`
    report += 'URLs:\n'
    for (const url of urls.slice(0, 5)) {
      report += `  - ${url}\n`
    }
    if (urls.length > 5) {
      report += `  ... and ${urls.length - 5} more\n`
    }
  }

  return report
}

// ─── Constants & Helpers ───────────────────────────────────────────────

export const CRAWLABILITY_CONSTANTS = {
  STATUS_CODES: {
    OK: 200,
    UNCRAWLABLE: 0,
    TIMEOUT: -1,
    DNS_ERROR: -2,
    CONNECTION_REFUSED: -3,
  },

  // Performance thresholds
  ACCEPTABLE_RESPONSE_TIME: 3000, // ms
  WARNING_RESPONSE_TIME: 5000, // ms
  TIMEOUT_THRESHOLD: 10000, // ms

  // Severity levels
  SEVERITY: {
    CRITICAL: 'critical', // Blocks crawling entirely
    WARNING: 'warning', // Slows crawling or unclear
    INFO: 'info', // Expected (admin, internal)
  },

  // Common patterns
  PATTERNS: {
    DOCTOR: '/doctors/[id]',
    HOSPITAL: '/hospitals/[slug]',
    ARTICLE: '/articles/[id]',
    ADMIN: '/admin/*',
    API: '/api/*',
    SYSTEM: '/__*',
  },
} as const

/**
 * Format root cause as actionable message
 */
export function formatRootCause(cause: string): string {
  const causePrefixes: Record<string, string> = {
    'Authentication Required': '🔒 Blocked by login wall',
    'JavaScript Rendering': '⚙️ Needs JavaScript rendering',
    'Connection Timeout': '⏱️ Server response timeout',
    'Network Error': '🔌 Network/connectivity issue',
    'API Route': '📡 API endpoint (not indexable)',
    'System Route': '🔧 Internal/system page',
  }

  for (const [key, prefix] of Object.entries(causePrefixes)) {
    if (cause.includes(key)) return prefix
  }

  return `❓ ${cause}`
}

/**
 * Check if a URL should be crawlable
 */
export function shouldBeCrawlable(url: string): boolean {
  const pattern = detectUrlPattern(url)

  // Public content patterns that SHOULD be crawlable
  const publicPatterns = [
    '/doctors/',
    '/hospitals/',
    '/articles/',
    '/conditions/',
    '/ayurveda/',
    '/learn/',
    '/formulary/',
    '/herbs/',
  ]

  // Protected patterns that SHOULD NOT be crawlable
  const protectedPatterns = ['/admin/', '/dashboard/', '/api/', '/__']

  for (const protectedPath of protectedPatterns) {
    if (pattern.includes(protectedPath)) return false
  }

  for (const public_ of publicPatterns) {
    if (pattern.includes(public_)) return true
  }

  return true // Default: assume should be crawlable
}

/**
 * Prioritize URLs for investigation
 */
export function prioritizeForInvestigation(tests: CrawlabilityTest[]): CrawlabilityTest[] {
  return tests.sort((a, b) => {
    // Critical first
    const severityOrder = { critical: 0, warning: 1, info: 2 }
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity]
    }

    // Then by whether it should be crawlable
    const aShould = shouldBeCrawlable(a.url)
    const bShould = shouldBeCrawlable(b.url)
    if (aShould !== bShould) {
      return aShould ? -1 : 1
    }

    // Then by pattern type
    return a.pageType?.localeCompare(b.pageType || '') || 0
  })
}
