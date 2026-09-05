/**
 * Meta Description Optimizer — Ayurconnect SEO v2
 *
 * Generates unique, action-oriented meta descriptions targeting 150-160 chars
 * Optimized for mobile SERP display + CTR improvement
 *
 * Character targets:
 * - Desktop SERP: ~155-160 chars visible
 * - Mobile SERP: ~150-160 chars visible (2 lines)
 * - Absolute max: 160 chars (beyond this, truncated with "...")
 *
 * Key principles:
 * - Action-oriented: "Book", "Learn", "Find", "Discover"
 * - Primary keyword in first 30 chars (improves SERP formatting)
 * - Unique per page (no duplicates across 756 pages)
 * - Includes call-to-action or value proposition
 * - No keyword stuffing or repeating terms
 */

import { clip } from '../seo'

// ─── Description Template Generators ───────────────────────────────────

/**
 * Doctor Profile Description
 *
 * Template: "Dr. [Name], [Specialty] with [Experience] years.
 *           Verified [Qualification]. Based in [Location].
 *           Book online consultation now at AyurConnect."
 *
 * Example: "Dr. Rajesh Kumar, Ayurvedic Physician with 12 years experience.
 *          BAMS qualified. Based in Kochi, Kerala.
 *          Book online consultation now at AyurConnect."
 *
 * Length: 155-160 chars
 */
export function generateDoctorDescription(
  name: string,
  specialty: string,
  experienceYears: number | null,
  qualification: string,
  location: string, // "City, State"
  clinic?: string | null,
): string {
  const nameClean = name.replace(/^Dr\.?\s*/i, '').trim()
  const experience =
    experienceYears && experienceYears > 0
      ? `${experienceYears} years experience`
      : 'active practice'

  const parts = [
    `Dr. ${nameClean}`,
    specialty,
    `with ${experience}`,
  ]

  const baseDesc = parts.join(', ') + `. ${qualification} qualified in ${location}.`
  const action = 'Book online consultation now on AyurConnect.'

  return clip(`${baseDesc} ${action}`, 160)
}

/**
 * Hospital/Clinic Description
 *
 * Template: "[Name] Ayurvedic hospital in [City].
 *           Specializes in [Specialties].
 *           [Beds/Rooms]. Book consultation online."
 *
 * Example: "Ayush Wellness Clinic Ayurvedic hospital in Kochi.
 *          Specializes in Panchakarma, Rejuvenation, Women's Health.
 *          30+ rooms. Book consultation online on AyurConnect."
 *
 * Length: 150-160 chars
 */
export function generateHospitalDescription(
  name: string,
  city: string,
  specialties?: string[] | null,
  beds?: number | null,
): string {
  const hospitalType = 'Ayurvedic hospital'
  const baseStart = `${name} ${hospitalType} in ${city}.`

  const specPart = specialties && specialties.length > 0
    ? ` Specializes in ${specialties.slice(0, 3).join(', ')}.`
    : ''

  const bedsPart = beds && beds > 0
    ? ` ${beds}+ rooms.`
    : ''

  const action = 'Book consultation online on AyurConnect.'

  const desc = `${baseStart}${specPart}${bedsPart} ${action}`
  return clip(desc, 160)
}

/**
 * Article/Content Description
 *
 * Template: "Learn about [Topic]. Expert guide covering [subtopics].
 *           [Key insight/benefit]. Discover more on AyurConnect."
 *
 * Example: "Learn about Panchakarma benefits. Expert guide covering
 *          detoxification, rejuvenation, doshas. Proven Ayurvedic therapy.
 *          Discover more on AyurConnect."
 *
 * Length: 150-160 chars
 */
export function generateArticleDescription(
  title: string,
  subtopic?: string | null,
  keyInsight?: string | null,
): string {
  const titleShort = title.length > 40 ? title.substring(0, 37) + '...' : title

  const parts = [`Learn about ${titleShort}.`]

  if (subtopic) {
    const subShort = subtopic.length > 50 ? subtopic.substring(0, 47) + '.' : subtopic
    parts.push(`Guide covering ${subShort}.`)
  }

  if (keyInsight) {
    const insightShort = keyInsight.length > 50 ? keyInsight.substring(0, 47) + '.' : keyInsight
    parts.push(insightShort)
  }

  parts.push('Explore on AyurConnect.')

  const desc = parts.join(' ')
  return clip(desc, 160)
}

/**
 * Directory/Listing Description (Doctors, Hospitals by Location/Specialty)
 *
 * Template: "Find verified Ayurveda [Category] in [Location].
 *           [Count] practitioners. [Specializations].
 *           Online booking available on AyurConnect."
 *
 * Example: "Find verified Ayurveda doctors in Kochi.
 *          120+ practitioners. Panchakarma, Rejuvenation specialists.
 *          Online booking available on AyurConnect."
 *
 * Length: 150-160 chars
 */
export function generateDirectoryDescription(
  type: 'doctor' | 'hospital',
  location: string,
  count?: number | null,
  specialties?: string[] | null,
): string {
  const typeLabel = type === 'doctor' ? 'doctors' : 'hospitals'
  const typeCapital = type === 'doctor' ? 'Doctors' : 'Hospitals'

  let desc = `Find verified Ayurveda ${typeLabel} in ${location}.`

  if (count && count > 0) {
    desc += ` ${count}+ ${typeLabel}.`
  }

  if (specialties && specialties.length > 0) {
    const specs = specialties.slice(0, 2).join(', ')
    desc += ` Specializations: ${specs}.`
  }

  desc += ' Online booking available on AyurConnect.'

  return clip(desc, 160)
}

/**
 * Specialty/Condition Description
 *
 * Template: "Explore Ayurvedic treatments for [Condition/Specialty].
 *           Expert practitioners. Personalized care plans.
 *           Book consultation online on AyurConnect."
 *
 * Example: "Explore Ayurvedic treatments for Diabetes Management.
 *          Expert practitioners. Personalized care plans.
 *          Book consultation online on AyurConnect."
 *
 * Length: 150-160 chars
 */
export function generateSpecialtyDescription(
  specialty: string,
  description?: string | null,
): string {
  const parts = [
    `Explore Ayurvedic treatments for ${specialty}.`,
    'Expert practitioners.',
    'Personalized care plans.',
    'Book consultation online on AyurConnect.',
  ]

  let desc = parts.join(' ')
  if (description && description.length < 60) {
    desc = `${specialty} — ${description}. Verified Ayurveda practitioners on AyurConnect. Book online.`
  }

  return clip(desc, 160)
}

/**
 * Condition/Disease Page Description
 *
 * Template: "[Condition] treatment with Ayurveda.
 *           Safe, natural remedies. Expert diagnosis & management.
 *           Book Ayurveda consultation online on AyurConnect."
 *
 * Example: "Diabetes treatment with Ayurveda.
 *          Safe, natural remedies. Expert diagnosis & management.
 *          Book Ayurveda consultation online on AyurConnect."
 *
 * Length: 150-160 chars
 */
export function generateConditionDescription(
  condition: string,
  remedy?: string | null,
): string {
  const parts = [
    `${condition} treatment with Ayurveda.`,
    'Safe, natural remedies.',
    'Expert diagnosis & management.',
    'Book consultation online on AyurConnect.',
  ]

  const desc = parts.join(' ')
  return clip(desc, 160)
}

// ─── Description Audit & Analysis ─────────────────────────────────────

export interface DescriptionAudit {
  url: string
  currentDescription?: string | null
  currentLength: number
  status: 'missing' | 'too_short' | 'optimal' | 'too_long' | 'duplicate'
  recommendedDescription?: string
  recommendedLength?: number
  pageType?: string
  uniqueChars?: number // Characters unique to this page
  isDuplicate?: boolean
  duplicateOf?: string // If duplicate, which URL
}

/**
 * Analyze description length and uniqueness
 */
export function auditDescription(
  url: string,
  description: string | null | undefined,
): DescriptionAudit {
  const currentDesc = description?.trim() || null
  const length = currentDesc?.length || 0

  let status: DescriptionAudit['status'] = 'optimal'

  if (!currentDesc) {
    status = 'missing'
  } else if (length < 120) {
    status = 'too_short'
  } else if (length > 160) {
    status = 'too_long'
  }

  return {
    url,
    currentDescription: currentDesc,
    currentLength: length,
    status,
  }
}

/**
 * Batch audit descriptions and detect duplicates
 */
export function auditMultipleDescriptions(
  entries: Array<{ url: string; description?: string | null }>,
): DescriptionAudit[] {
  const audits = entries.map(({ url, description }) =>
    auditDescription(url, description),
  )

  // Detect duplicates
  const descByUrl = new Map<string, string[]>()
  audits.forEach((audit) => {
    if (audit.currentDescription) {
      const key = audit.currentDescription
      if (!descByUrl.has(key)) {
        descByUrl.set(key, [])
      }
      descByUrl.get(key)!.push(audit.url)
    }
  })

  // Mark duplicates
  audits.forEach((audit) => {
    if (audit.currentDescription) {
      const urls = descByUrl.get(audit.currentDescription)
      if (urls && urls.length > 1) {
        audit.isDuplicate = true
        audit.duplicateOf = urls[0] === audit.url ? urls[1] : urls[0]
        audit.status = 'duplicate'
      }
    }
  })

  return audits
}

/**
 * Get audit summary statistics
 */
export function getDescriptionAuditSummary(audits: DescriptionAudit[]) {
  const total = audits.length
  const missing = audits.filter((a) => a.status === 'missing').length
  const tooShort = audits.filter((a) => a.status === 'too_short').length
  const optimal = audits.filter((a) => a.status === 'optimal').length
  const tooLong = audits.filter((a) => a.status === 'too_long').length
  const duplicates = audits.filter((a) => a.status === 'duplicate').length

  return {
    total,
    missing,
    tooShort,
    optimal,
    tooLong,
    duplicates,
    needsAction: missing + tooShort + tooLong + duplicates,
    percentage: {
      missing: ((missing / total) * 100).toFixed(1),
      tooShort: ((tooShort / total) * 100).toFixed(1),
      optimal: ((optimal / total) * 100).toFixed(1),
      tooLong: ((tooLong / total) * 100).toFixed(1),
      duplicates: ((duplicates / total) * 100).toFixed(1),
    },
  }
}

// ─── CSV Export for GSC/Audit ──────────────────────────────────────────

/**
 * Generate CSV for bulk description updates
 */
export function generateDescriptionAuditCSV(audits: DescriptionAudit[]): string {
  const header =
    'URL,Current Description,Length,Status,Page Type,Recommendation,Rec Length\n'
  const rows = audits.map((a) =>
    [
      a.url,
      a.currentDescription
        ? `"${a.currentDescription.replace(/"/g, '""')}"`
        : '(empty)',
      a.currentLength,
      a.status,
      a.pageType || 'unknown',
      a.recommendedDescription
        ? `"${a.recommendedDescription.replace(/"/g, '""')}"`
        : 'see template',
      a.recommendedLength || '',
    ].join(','),
  )
  return header + rows.join('\n')
}

// ─── Constants & Helpers ───────────────────────────────────────────────

export const DESCRIPTION_CONSTANTS = {
  MIN_CHARS: 100,
  OPTIMAL_MIN: 150,
  OPTIMAL_MAX: 160,
  MAX_CHARS: 160, // Hard limit before Google truncates

  PAGE_TYPES: {
    DOCTOR: 'doctor-profile',
    HOSPITAL: 'hospital-profile',
    ARTICLE: 'article',
    SPECIALTY: 'specialty-directory',
    CONDITION: 'condition-directory',
    DIRECTORY: 'directory-listing',
    LOCATION: 'location-listing',
  },
} as const

/**
 * Detect page type from URL pattern
 */
export function detectDescriptionPageType(url: string): string {
  if (url.startsWith('/doctors/') && !url.includes('/')) {
    return DESCRIPTION_CONSTANTS.PAGE_TYPES.DOCTOR
  }
  if (url.startsWith('/hospitals/')) {
    return DESCRIPTION_CONSTANTS.PAGE_TYPES.HOSPITAL
  }
  if (url.startsWith('/articles/')) {
    return DESCRIPTION_CONSTANTS.PAGE_TYPES.ARTICLE
  }
  if (url.includes('/ayurveda/')) {
    return DESCRIPTION_CONSTANTS.PAGE_TYPES.SPECIALTY
  }
  if (url.includes('/conditions/')) {
    return DESCRIPTION_CONSTANTS.PAGE_TYPES.CONDITION
  }
  if (
    url.includes('/doctors/location/') ||
    url.includes('/doctors/specialization/') ||
    url.includes('/hospitals/location/')
  ) {
    return DESCRIPTION_CONSTANTS.PAGE_TYPES.DIRECTORY
  }
  return 'unknown'
}

export type DescriptionPageType = typeof DESCRIPTION_CONSTANTS.PAGE_TYPES[keyof typeof DESCRIPTION_CONSTANTS.PAGE_TYPES]
