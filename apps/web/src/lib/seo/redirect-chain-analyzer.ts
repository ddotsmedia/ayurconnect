/**
 * Redirect Chain Analyzer & Consolidator — Ayurconnect SEO v2
 *
 * Identifies and consolidates redirect chains that slow crawl efficiency.
 * Converts:
 *   A → B → C → D (multiple hops)
 * Into:
 *   A → D (direct)
 *
 * Benefits:
 * - Faster crawl (fewer HTTP requests per page)
 * - Better user experience (fewer redirects = faster load)
 * - Cleaner redirect flow
 * - Improved Page Experience signals
 *
 * HTTP Status Codes:
 * - 301: Permanent redirect (moved permanently)
 * - 302: Temporary redirect (moved temporarily)
 * - 303: See Other (POST redirect)
 * - 307: Temporary redirect (preserves method)
 * - 308: Permanent redirect (preserves method)
 *
 * Problem: Chains like 308→307→301 waste crawl budget
 */

/**
 * Represents a single redirect from source to destination
 */
export interface Redirect {
  source: string
  destination: string
  status: 301 | 302 | 303 | 307 | 308
  permanent: boolean
}

/**
 * Represents a chain of redirects
 */
export interface RedirectChain {
  chain: Redirect[] // First item source → last item destination
  length: number // Number of hops (should be 1 for optimal)
  source: string // Starting URL
  destination: string // Final destination
  hasTemporary: boolean // Has any 307/302 (temporary)
  hasPermanent: boolean // Has any 301/308 (permanent)
  consolidated?: Redirect // The consolidated single redirect
  canConsolidate: boolean
}

/**
 * Audit result for a single URL
 */
export interface RedirectAudit {
  url: string
  status: number
  statusName: 'permanent' | 'temporary' | 'other'
  isPartOfChain: boolean
  chain?: RedirectChain
  recommendation?: string
  action?: 'consolidate' | 'remove' | 'keep' | 'investigate'
}

// ─── Redirect Chain Detection & Analysis ──────────────────────────────

/**
 * Parse a redirect URL to extract path
 * Handles: /old-path, https://ayurconnect.com/old-path, etc.
 */
function normalizeUrl(url: string): string {
  try {
    // If it's a full URL, extract path
    if (url.startsWith('http')) {
      const urlObj = new URL(url)
      return urlObj.pathname
    }
    // Already a path
    return url
  } catch {
    return url
  }
}

/**
 * Analyze a redirect to categorize it
 */
export function analyzeRedirect(source: string, destination: string, status: number): Redirect {
  const permanent = status === 301 || status === 308
  return {
    source: normalizeUrl(source),
    destination: normalizeUrl(destination),
    status: status as 301 | 302 | 303 | 307 | 308,
    permanent,
  }
}

/**
 * Build a redirect chain from a list of redirects
 * Connects A→B→C→D into a single chain structure
 */
export function buildRedirectChain(
  startUrl: string,
  redirects: Redirect[],
  maxHops: number = 10,
): RedirectChain | null {
  const chain: Redirect[] = []
  let current = normalizeUrl(startUrl)
  const visited = new Set<string>()

  for (let i = 0; i < maxHops; i++) {
    // Find redirect starting from current URL
    const redirect = redirects.find((r) => r.source === current)

    if (!redirect) {
      // No more redirects, we've reached the final destination
      break
    }

    if (visited.has(redirect.source)) {
      // Circular redirect detected!
      return null
    }

    visited.add(redirect.source)
    chain.push(redirect)
    current = redirect.destination
  }

  if (chain.length === 0) {
    return null // Not part of a chain
  }

  const hasTemporary = chain.some((r) => !r.permanent)
  const hasPermanent = chain.some((r) => r.permanent)

  return {
    chain,
    length: chain.length,
    source: chain[0].source,
    destination: chain[chain.length - 1].destination,
    hasTemporary,
    hasPermanent,
    canConsolidate: chain.length > 1,
  }
}

/**
 * Consolidate a redirect chain into a single redirect
 * A→B→C→D becomes A→D
 */
export function consolidateChain(chain: RedirectChain): Redirect {
  // Use the status of the FIRST redirect (most conservative)
  // If chain has any temporary, use temporary; otherwise permanent
  const status = chain.hasTemporary ? 307 : chain.chain[0].status
  const permanent = chain.chain[0].permanent

  return {
    source: chain.source,
    destination: chain.destination,
    status,
    permanent,
  }
}

/**
 * Find all redirect chains in a list of redirects
 */
export function findAllRedirectChains(redirects: Redirect[]): RedirectChain[] {
  const chains: RedirectChain[] = []
  const processedSources = new Set<string>()

  for (const redirect of redirects) {
    if (processedSources.has(redirect.source)) {
      continue // Already processed as part of another chain
    }

    const chain = buildRedirectChain(redirect.source, redirects)

    if (chain && chain.length > 1) {
      chains.push(chain)
      // Mark all URLs in this chain as processed
      for (const r of chain.chain) {
        processedSources.add(r.source)
      }
    }
  }

  return chains
}

/**
 * Identify which redirects are chained (have incoming or outgoing redirects)
 */
export function identifyChainedRedirects(
  redirects: Redirect[],
): Map<string, 'source' | 'destination' | 'both'> {
  const chained = new Map<string, 'source' | 'destination' | 'both'>()

  for (const redirect of redirects) {
    const sourceChained = redirects.some((r) => r.destination === redirect.source)
    const destChained = redirects.some((r) => r.source === redirect.destination)

    if (sourceChained && destChained) {
      chained.set(redirect.source, 'both')
    } else if (sourceChained) {
      chained.set(redirect.source, 'destination')
    } else if (destChained) {
      chained.set(redirect.source, 'source')
    }
  }

  return chained
}

// ─── Redirect Audit & Analysis ────────────────────────────────────────

/**
 * Audit a URL that has a redirect status
 */
export function auditRedirect(
  url: string,
  status: number,
  redirectChains: RedirectChain[],
): RedirectAudit {
  const normalized = normalizeUrl(url)
  const statusName =
    status === 301 || status === 308
      ? 'permanent'
      : status === 302 || status === 307
        ? 'temporary'
        : 'other'

  // Find if this URL is part of a chain
  const chain = redirectChains.find((c) => c.source === normalized)

  let action: RedirectAudit['action'] = 'keep'
  let recommendation = `${statusName} redirect`

  if (chain) {
    action = 'consolidate'
    recommendation = `Part of ${chain.length}-hop chain: ${chain.source} → ${chain.destination}`
  } else if (status === 307 || status === 302) {
    action = 'investigate' // Temporary redirects should usually be permanent
    recommendation = 'Consider converting to permanent (301/308)'
  }

  return {
    url: normalized,
    status,
    statusName,
    isPartOfChain: !!chain,
    chain,
    recommendation,
    action,
  }
}

/**
 * Batch audit redirects
 */
export function auditMultipleRedirects(
  redirects: Redirect[],
): { audits: RedirectAudit[]; chains: RedirectChain[] } {
  const chains = findAllRedirectChains(redirects)
  const audits = redirects.map((r) => auditRedirect(r.source, r.status, chains))

  return { audits, chains }
}

/**
 * Get audit summary statistics
 */
export function getRedirectAuditSummary(audits: RedirectAudit[], chains: RedirectChain[]) {
  const total = audits.length
  const permanent = audits.filter((a) => a.statusName === 'permanent').length
  const temporary = audits.filter((a) => a.statusName === 'temporary').length
  const chained = audits.filter((a) => a.isPartOfChain).length

  const maxChainLength = chains.length > 0 ? Math.max(...chains.map((c) => c.length)) : 1
  const avgChainLength = chains.length > 0
    ? (chains.reduce((sum, c) => sum + c.length, 0) / chains.length).toFixed(2)
    : '1.00'

  return {
    total,
    permanent,
    temporary,
    chainedCount: chained,
    chainsFound: chains.length,
    maxChainLength,
    avgChainLength,
    consolidationOpportunities: chains.filter((c) => c.canConsolidate).length,
    percentage: {
      permanent: ((permanent / total) * 100).toFixed(1),
      temporary: ((temporary / total) * 100).toFixed(1),
      chained: ((chained / total) * 100).toFixed(1),
    },
  }
}

// ─── CSV Export & Reporting ───────────────────────────────────────────

/**
 * Generate CSV for redirect chain analysis
 */
export function generateRedirectChainCSV(
  audits: RedirectAudit[],
  chains: RedirectChain[],
): string {
  const header = 'Source URL,Destination,Status,Type,Chain Length,Action,Recommendation\n'

  const rows = audits.map((a) => {
    const chainInfo = a.chain
      ? `${a.chain.length} hops → ${a.chain.destination}`
      : 'Direct (optimal)'

    return [
      a.url,
      a.chain ? a.chain.destination : '(direct)',
      a.status,
      a.statusName,
      a.chain ? a.chain.length : 1,
      a.action,
      a.recommendation,
    ]
      .map((v) => (typeof v === 'string' && v.includes(',') ? `"${v}"` : v))
      .join(',')
  })

  return header + rows.join('\n')
}

/**
 * Generate consolidation script for next.config.js
 * Shows the direct redirects needed after consolidation
 */
export function generateConsolidationScript(chains: RedirectChain[]): string {
  const consolidatedRedirects = chains
    .filter((c) => c.canConsolidate)
    .map((c) => {
      const consolidated = consolidateChain(c)
      return `  { source: '${consolidated.source}', destination: '${consolidated.destination}', permanent: ${consolidated.permanent} },`
    })

  return `// Consolidated redirects (${chains.length} chains merged):\n${consolidatedRedirects.join('\n')}`
}

// ─── Constants ─────────────────────────────────────────────────────────

export const REDIRECT_CONSTANTS = {
  STATUS_CODES: {
    PERMANENT_301: 301,
    TEMPORARY_302: 302,
    SEE_OTHER_303: 303,
    TEMPORARY_307: 307,
    PERMANENT_308: 308,
  },

  MAX_CHAIN_HOPS: 10, // Red flag if redirects exceed this
  OPTIMAL_HOPS: 1, // Ideal: direct redirect (no chains)

  PROBLEMATIC_STATUS: [302, 303, 307], // Temporary redirects (shouldn't be chained)
} as const

/**
 * Format redirect status code as human-readable
 */
export function formatRedirectStatus(status: number): string {
  const statusMap: Record<number, string> = {
    301: '301 Moved Permanently',
    302: '302 Found (Temporary)',
    303: '303 See Other',
    307: '307 Temporary Redirect',
    308: '308 Permanent Redirect',
  }
  return statusMap[status] || `${status} Unknown`
}

/**
 * Detect if a redirect chain is problematic
 */
export function isProblematicChain(chain: RedirectChain): boolean {
  return (
    chain.length > 3 || // More than 3 hops
    (chain.hasTemporary && chain.length > 1) || // Any temporary redirect in a chain
    chain.chain.some((r) => r.status === 303) // 303 should never be in a chain
  )
}

export type RedirectStatus = typeof REDIRECT_CONSTANTS.STATUS_CODES[keyof typeof REDIRECT_CONSTANTS.STATUS_CODES]
