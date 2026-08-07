// Central Zod schemas for admin forms. Colocated here so both the form
// components and the store validation share one source of truth.
//
// Add a schema when you introduce a new form; re-use the field-level
// validators (urlOrEmpty, phoneOrEmpty, plainText) so error copy stays
// consistent across the admin surface.

import { z } from 'zod'

// ─── Reusable field validators ────────────────────────────────────────

// URL that may be empty — settings pages have optional social links.
export const urlOrEmpty = z.string().trim().refine(
  (v) => v === '' || /^https?:\/\/\S+\.\S+/i.test(v),
  { message: 'Must be a valid URL starting with http:// or https:// (or leave blank)' },
)

// E.164-ish phone (+ digits, spaces, dashes, parens permitted). Empty ok.
export const phoneOrEmpty = z.string().trim().refine(
  (v) => v === '' || /^\+?[\d\s\-()]{7,20}$/.test(v),
  { message: 'Must be a valid phone number (or leave blank)' },
)

// Freeform text with a max length. Sensible for brand copy / taglines.
export const plainTextOrEmpty = (max = 200) =>
  z.string().trim().max(max, `At most ${max} characters`)

// ─── Decline / rejection reason ───────────────────────────────────────

export const declineSchema = z.object({
  itemId: z.string().min(1, 'itemId is required'),
  reason: z
    .string()
    .trim()
    .min(10, 'Reason must be at least 10 characters so the owner can act on it')
    .max(1000, 'Reason must be at most 1000 characters'),
})
export type DeclineInput = z.infer<typeof declineSchema>

// ─── Site settings ────────────────────────────────────────────────────
// Keys mirror what apps/web/src/app/admin/settings/page.tsx wires up
// (GROUPS at the top of that file). Each key is optional (empty string
// allowed) — the settings backend deletes empty keys server-side.

export const settingsSchema = z.object({
  // Social links
  'social.facebook':  urlOrEmpty,
  'social.instagram': urlOrEmpty,
  'social.youtube':   urlOrEmpty,
  'social.linkedin':  urlOrEmpty,
  'social.twitter':   urlOrEmpty,
  'social.whatsapp':  urlOrEmpty,
  'social.telegram':  urlOrEmpty,
  // Contact
  'contact.email':    z.string().trim().refine(
    (v) => v === '' || z.string().email().safeParse(v).success,
    { message: 'Must be a valid email (or leave blank)' },
  ),
  'contact.phone':    phoneOrEmpty,
  'contact.address':  plainTextOrEmpty(300),
  // Brand
  'brand.tagline':    plainTextOrEmpty(140),
  'brand.copyright':  plainTextOrEmpty(200),
}).partial()   // .partial() so unknown keys don't break — server is source of truth for full key list

export type SettingsInput = z.infer<typeof settingsSchema>
