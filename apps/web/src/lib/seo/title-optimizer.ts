/**
 * Title Tag Optimizer — Ayurconnect SEO v2
 *
 * Generates optimized title tags targeting 50-60 characters
 * Integrates primary keywords + location/specialty where applicable
 * Complies with GSC preview limits + mobile SERP constraints
 *
 * Character targets:
 * - Desktop SERP: 55-60 chars (Google shows ~65-70 before truncation)
 * - Mobile SERP:  50-55 chars (Google shows ~47-50 before truncation)
 * - Target: 50-60 chars to safely display on both
 */

// ─── Title Template Generators ────────────────────────────────────────

/**
 * Doctor Profile Title
 * Template: "Dr. [FirstName] | [Specialty] in [City]"
 * Example: "Dr. Rajesh | Ayurvedic Physician in Kochi"
 * Length: ~40-52 chars (leaves room for "| AyurConnect" template)
 */
export function generateDoctorTitle(
  name: string,
  specialty: string,
  city: string,
): string {
  // Parse "Dr. " prefix if included
  const nameClean = name.replace(/^Dr\.?\s*/i, '').trim()
  const firstName = nameClean.split(' ')[0] || nameClean

  // Shorten specialty if needed
  const specialtyShort = specialty.length > 25 ? specialty.substring(0, 22) + '...' : specialty

  // Handle multi-word cities
  const cityShort = city.length > 15 ? city.substring(0, 12) + '.' : city

  const title = `Dr. ${firstName} | ${specialtyShort} in ${cityShort}`
  return title
}

/**
 * Hospital Profile Title
 * Template: "[Name] - [City] | Ayurvedic Hospital"
 * Example: "Ayush Wellness Clinic - Kochi | Ayurvedic Hospital"
 * Length: ~45-55 chars
 */
export function generateHospitalTitle(
  name: string,
  city: string,
): string {
  const nameShort = name.length > 30 ? name.substring(0, 27) + '...' : name
  const cityShort = city.length > 15 ? city.substring(0, 12) + '.' : city
  const title = `${nameShort} - ${cityShort} | Ayurvedic Hospital`
  return title
}

/**
 * Content/Article Title
 * Template: "[Title] | Ayurvedic [Topic]"
 * Example: "Panchakarma Benefits | Ayurvedic Treatment Guide"
 * Length: ~45-55 chars
 */
export function generateArticleTitle(
  title: string,
  topic: string,
): string {
  // Truncate long titles to fit the 50-60 char target
  // Reserve ~28 chars for " | Ayurvedic " + topic
  const MAX_TITLE = 50 - 15 - topic.length
  const titleTrunc = title.length > MAX_TITLE ? title.substring(0, MAX_TITLE - 1) + '…' : title
  return `${titleTrunc} | Ayurvedic ${topic}`
}

/**
 * Specialty Directory Title
 * Template: "Ayurveda [Specialty] in [Location]"
 * Example: "Ayurveda Panchakarma in Kochi | Kerala"
 * Length: ~45-55 chars
 */
export function generateSpecialtyTitle(
  specialty: string,
  location: string,
): string {
  const specialtyShort = specialty.length > 20 ? specialty.substring(0, 17) + '...' : specialty
  const locationShort = location.length > 15 ? location.substring(0, 12) + '.' : location
  const title = `Ayurveda ${specialtyShort} in ${locationShort}`
  return title
}

/**
 * Condition/Disease Directory Title
 * Template: "[Condition] Treatment | Ayurvedic Remedies in [City]"
 * Example: "Diabetes Treatment | Ayurvedic Remedies in Kochi"
 * Length: ~50-55 chars
 */
export function generateConditionTitle(
  condition: string,
  city: string,
): string {
  const condShort = condition.length > 20 ? condition.substring(0, 17) + '...' : condition
  const cityShort = city.length > 12 ? city.substring(0, 9) + '.' : city
  const title = `${condShort} Treatment | Ayurvedic in ${cityShort}`
  return title
}

/**
 * Location-based Listing Title
 * Template: "Ayurveda Doctors/Hospitals in [Location]"
 * Example: "Ayurveda Doctors in Kochi | Kerala"
 * Length: ~45-55 chars
 */
export function generateLocationTitle(
  type: 'doctor' | 'hospital',
  location: string,
): string {
  const locationShort = location.length > 15 ? location.substring(0, 12) + '.' : location
  const title = `Ayurveda ${type === 'doctor' ? 'Doctors' : 'Hospitals'} in ${locationShort}`
  return title
}

// ─── Title Length Analysis ────────────────────────────────────────────

export interface TitleAudit {
  url: string
  currentTitle: string
  currentLength: number
  status: 'too_short' | 'optimal' | 'too_long'
  recommendedTitle?: string
  recommendedLength?: number
  savingsChars?: number
  pageType?: string
}

/**
 * Analyze title length against GSC-safe ranges
 */
export function auditTitleLength(url: string, title: string): TitleAudit {
  const length = title.length
  let status: 'too_short' | 'optimal' | 'too_long' = 'optimal'

  if (length < 30) {
    status = 'too_short'
  } else if (length > 60) {
    status = 'too_long'
  }

  return {
    url,
    currentTitle: title,
    currentLength: length,
    status,
  }
}

/**
 * Batch audit multiple titles
 */
export function auditMultipleTitles(entries: Array<{ url: string; title: string }>): TitleAudit[] {
  return entries.map(({ url, title }) => auditTitleLength(url, title))
}

/**
 * Get audit summary statistics
 */
export function getAuditSummary(audits: TitleAudit[]) {
  const total = audits.length
  const tooShort = audits.filter(a => a.status === 'too_short').length
  const optimal = audits.filter(a => a.status === 'optimal').length
  const tooLong = audits.filter(a => a.status === 'too_long').length

  return {
    total,
    tooShort,
    optimal,
    tooLong,
    percentage: {
      tooShort: ((tooShort / total) * 100).toFixed(1),
      optimal: ((optimal / total) * 100).toFixed(1),
      tooLong: ((tooLong / total) * 100).toFixed(1),
    },
  }
}

// ─── Export/Format for GSC Import ─────────────────────────────────────

/**
 * Generate CSV for bulk URL updates
 * Format: URL, Old Title, New Title, Characters, Status
 */
export function generateAuditCSV(audits: TitleAudit[]): string {
  const header = 'URL,Current Title,Character Count,Status,Page Type,Recommendation\n'
  const rows = audits.map(a =>
    [
      a.url,
      `"${a.currentTitle.replace(/"/g, '""')}"`,
      a.currentLength,
      a.status,
      a.pageType || 'unknown',
      a.recommendedTitle ? `"${a.recommendedTitle.replace(/"/g, '""')}"` : 'see pattern',
    ].join(','),
  )
  return header + rows.join('\n')
}

// ─── Constants ─────────────────────────────────────────────────────

export const TITLE_CONSTANTS = {
  MIN_CHARS: 30,
  OPTIMAL_MIN: 50,
  OPTIMAL_MAX: 60,
  MAX_CHARS: 70, // Hard limit before Google truncates

  BRAND_SUFFIX: ' | AyurConnect', // 14 chars
  BRAND_SUFFIX_LENGTH: 14,

  // Reserve for template suffix
  CONTENT_MAX: 50 - 14, // 36 chars for content + 14 for "| AyurConnect"
  CONTENT_OPTIMAL_MAX: 60 - 14, // 46 chars

  PAGE_TYPES: {
    DOCTOR: 'doctor-profile',
    HOSPITAL: 'hospital-profile',
    ARTICLE: 'article',
    SPECIALTY: 'specialty-directory',
    CONDITION: 'condition-directory',
    LOCATION: 'location-listing',
  },
} as const

/**
 * Type-safe helper to get page type from URL pattern
 */
export function detectPageType(url: string): string {
  if (url.startsWith('/doctors/') && url.match(/\/doctors\/[a-z0-9-]+$/)) return TITLE_CONSTANTS.PAGE_TYPES.DOCTOR
  if (url.startsWith('/hospitals/')) return TITLE_CONSTANTS.PAGE_TYPES.HOSPITAL
  if (url.startsWith('/articles/')) return TITLE_CONSTANTS.PAGE_TYPES.ARTICLE
  if (url.includes('/ayurveda/')) return TITLE_CONSTANTS.PAGE_TYPES.SPECIALTY
  if (url.includes('/conditions/')) return TITLE_CONSTANTS.PAGE_TYPES.CONDITION
  return 'unknown'
}

export type PageType = typeof TITLE_CONSTANTS.PAGE_TYPES[keyof typeof TITLE_CONSTANTS.PAGE_TYPES]
