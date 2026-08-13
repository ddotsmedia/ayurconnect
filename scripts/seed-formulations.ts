#!/usr/bin/env tsx
// scripts/seed-formulations.ts — Idempotent seeder for AyurvedaFormulation
// rows. Targets the EXISTING model (packages/db/prisma/schema.prisma) —
// does NOT create a new table, does NOT run migrations.
//
// Why the script exists: GSC 404 batch 2.1 (2026-08-11) listed 51 formulary
// slugs Google had indexed but that don't exist in the DB. Batch 2's commit
// (11e5bdc) redirected legacy patterns but did NOT touch formulary — the
// prior turn's user decision was to seed real formulations rather than
// blackhole them via self-heal.
//
// Usage (on the VPS, where DATABASE_URL is set):
//
//   cd /opt/ayurconnect
//   source apps/api/.env       # brings in DATABASE_URL
//   pnpm formulations:seed     # upserts every entry in FORMULATIONS below
//
// Idempotent: uses `upsert` on the unique slug, so re-running is safe and
// updates any row whose data has been edited in this file since the last
// run. Manual admin-panel edits will be OVERWRITTEN if the slug is in this
// list — use the admin panel OR this script, not both, per formulation.
//
// ── ADDING MORE FORMULATIONS ─────────────────────────────────────────────
// Copy the Ksheerabala block below. Fill in ONLY what you have a citable
// source for — do NOT invent dosages, ingredients, contraindications, or
// preparation methods. Empty is better than wrong. Bad data on a medical
// site can cause real harm.
//
// Required fields: name, slug, category. Everything else is optional.
// Category must be one of: guggulu | choornam | kashaya | arishtam |
// asava | taila | ghritam | lehyam | vati | rasa. See
// packages/db/prisma/schema.prisma model AyurvedaFormulation.

import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Type mirrors the AyurvedaFormulation model input. Kept explicit so a
// schema change forces a type error here instead of silently drifting.
type FormulationSeed = {
  slug:              string
  name:              string
  sanskritName?:     string | null
  malayalamName?:    string | null
  classicalText?:    string | null
  category:          'guggulu' | 'choornam' | 'kashaya' | 'arishtam' | 'asava' | 'taila' | 'ghritam' | 'lehyam' | 'vati' | 'rasa'
  ingredients?:      string[]
  primaryUses?:      string[]
  doshaImpact?:      string | null
  typicalDose?:      string | null
  anupanaCommon?:    string | null
  contraindications?: string | null
  sideEffects?:      string | null
  availability?:     string | null
  manufacturers?:    string[]
  description?:      string | null
}

const FORMULATIONS: FormulationSeed[] = [
  // ── Ksheerabala Taila (101 Avarthi) ──
  // Source data provided in prompt 2026-08-13. Cross-cited against
  // sahasrayogam.com (verifiedUrl in prompt).
  //
  // Mapping notes: task's `dateRange`, `preparationMethod`, `verifiedUrl`,
  // and `authenticityStatus` fields have no dedicated column in the existing
  // model — folded into `description` so nothing is lost.
  {
    slug:          'ksheerabala-101-avarthi',
    name:          'Ksheerabala Taila (101 Avarthi)',
    sanskritName:  'क्षीरबल तैल',
    category:      'taila',
    classicalText: 'Sahasrayogam; Bhaisajya Ratnavali (Balarogadhikara 163-166)',
    ingredients: [
      'Bala (Sida cordifolia)',
      'Ashwagandha (Withania somnifera)',
      'Sesame oil (Sesamum indicum)',
      'Milk',
    ],
    primaryUses: [
      'Neuromuscular support',
      'Joint pain relief',
      'Post-injury recovery',
      'Post-partum care',
    ],
    typicalDose:       '5–10 ml daily as external application (or as directed by a qualified practitioner).',
    contraindications: 'Avoid in high Kapha states and during acute febrile illness. Not for self-medication in unmanaged clinical conditions — consult a qualified Ayurveda physician.',
    availability:      'widely available',
    description: [
      'Ksheerabala 101 Avarthi is a highly-processed medicated oil where the base infusion is subjected to 101 successive avarthanas (paka cycles) — each round further concentrating the herbal fraction into the sesame-oil vehicle. The "Avarthi" number is what distinguishes 21, 41, 101, and higher variants; higher counts are considered more potent and are preferred for chronic vata disorders and post-natal recovery.',
      '',
      'Classical source: Sahasrayogam (medicinal compendium) with the Ksheerabala formula traceable through Bhaisajya Ratnavali (Balarogadhikara verses 163–166, ~19th century). Reference: https://sahasrayogam.com/products/softgel-capsules/ksheerabala-101-avarti/',
      '',
      'Preparation (traditional): sesame oil is decocted with bala + ashwagandha and cow milk through repeated paka cycles until the desired avarthi count is reached — a labour-intensive process that concentrates lipid-soluble constituents.',
    ].join('\n'),
  },

  // ── ADD MORE FORMULATIONS HERE ───────────────────────────────────────
  // Copy the block above. Only include fields you have a citable source
  // for. Delete any field where you'd otherwise be guessing. Empty is
  // safer than fabricated on a medical content site.
]

async function main() {
  console.log(`Seeding ${FORMULATIONS.length} AyurvedaFormulation row(s)…\n`)

  let inserted = 0
  let updated  = 0

  for (const f of FORMULATIONS) {
    const existing = await prisma.ayurvedaFormulation.findUnique({ where: { slug: f.slug } })
    const result = await prisma.ayurvedaFormulation.upsert({
      where:  { slug: f.slug },
      create: f,
      update: f,
    })
    if (existing) {
      updated++
      console.log(`  ↻ updated  ${result.slug}  → /formulary/${result.slug}`)
    } else {
      inserted++
      console.log(`  + inserted ${result.slug}  → /formulary/${result.slug}`)
    }
  }

  const total = await prisma.ayurvedaFormulation.count()

  console.log('')
  console.log(`  inserted: ${inserted}`)
  console.log(`  updated:  ${updated}`)
  console.log(`  total in DB: ${total}`)
  console.log('')
  console.log('✓ Done. Each URL above should now return 200 at /formulary/<slug>.')
  console.log('')
  console.log('  NOTE: formulations are NOT currently in the Meilisearch index')
  console.log('  (search-sync.ts INDEXES map covers doctors/hospitals/herbs/articles).')
  console.log('  These rows are reachable via direct URL + the /formulary listing,')
  console.log('  but will not appear in site-wide /search results until the Meili')
  console.log('  config is extended. Follow-up task, not part of this seed.')
}

main()
  .catch((err) => { console.error(err); process.exit(1) })
  .finally(() => prisma.$disconnect())
