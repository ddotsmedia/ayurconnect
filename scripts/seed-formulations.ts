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

  // ── Batch 1 (2026-08-14) — 5 formulations owner-verified ────────────
  // All entries user-verified against classical sources; owner accepted
  // responsibility for medical accuracy. Field mapping notes (repeated
  // from Ksheerabala block): task's dateRange, preparationMethod,
  // verifiedUrl, verifiedDate, authenticityStatus, and structured
  // ingredient objects have no dedicated columns — folded into
  // ingredients[] (as "Name (Sanskrit, Scientific)" strings) and
  // description (for prose metadata).

  // ── Dhanvantaram Taila (101 Avarthi) ──
  {
    slug:          'dhanvantaram-101-avarthi',
    name:          'Dhanvantaram Taila (101 Avarthi)',
    sanskritName:  'धन्वन्तरम तैल',
    category:      'taila',
    classicalText: 'Ashtanga Hridaya; Sahasrayoga',
    ingredients: [
      'Bala (बल, Sida cordifolia)',
      'Ashwagandha (अश्वगंधा, Withania somnifera)',
      'Sesame oil (Sesamum indicum)',
      'Milk (दुध)',
    ],
    primaryUses: [
      'Arthritis',
      'Joint pain relief',
      'Post-injury recovery',
      'Neurological support',
      'Muscle pain',
    ],
    typicalDose:       '5–10 ml daily massage over affected area (or as directed by a qualified practitioner).',
    contraindications: 'Avoid during acute inflammation; not for high Pitta. Consult a qualified Ayurveda physician before use.',
    availability:      'widely available',
    description: [
      'Dhanvantaram Taila is a classical medicated oil widely used in Kerala Ayurveda for neuromuscular and joint disorders. The 101 Avarthi variant is processed through 101 successive paka cycles, considered the most potent grade for chronic vata conditions and post-injury recovery.',
      '',
      'Classical source: Ashtanga Hridaya (Vagbhata, ~7th century) and Sahasrayoga (medieval Kerala compendium). Reference: https://ask-ayurveda.com/wiki/article/dhanvantaram-taila',
      '',
      'Preparation (traditional): oil infused with 101 successive herb-milk decoctions using bala, ashwagandha and supporting dravyas — labour-intensive process concentrating lipid-soluble constituents into a sesame-oil vehicle.',
    ].join('\n'),
  },

  // ── Phala Ghritam ──
  {
    slug:          'phala-ghritam',
    name:          'Phala Ghritam',
    sanskritName:  'फल घृत',
    category:      'ghritam',
    classicalText: 'Charaka Samhita; Sushruta Samhita; Ashtanga Hridaya',
    ingredients: [
      'Ghee (घृत, Ghrita — clarified butter)',
      'Dates (खजूर, Khajura — Phoenix dactylifera)',
      'Raisins (मनुका, Manuka — Vitis vinifera)',
      'Sesame oil (Sesamum indicum)',
    ],
    primaryUses: [
      'Brain health',
      'Memory enhancement',
      'Cognitive clarity',
      'Rejuvenation',
      'Fertility support',
    ],
    typicalDose:       '1–2 teaspoons daily with warm milk (or as directed by a qualified practitioner).',
    contraindications: 'Avoid in high Kapha; not for acute indigestion. Consult a qualified Ayurveda physician before use.',
    availability:      'widely available',
    description: [
      'Phala Ghritam is a classical fruit-and-ghee preparation described across the three foundational texts of Ayurveda. Traditionally administered as a medhya-rasayana (cognition-supporting rejuvenator) and used in fertility and post-natal contexts.',
      '',
      'Classical source: Charaka Samhita, Sushruta Samhita, and Ashtanga Hridaya (~1st–7th century). Reference: https://ask-ayurveda.com/wiki/article/phala-ghritam',
      '',
      'Preparation (traditional): dried fruits infused into pure ghee with supporting herbs through classical ghrita-paka methodology.',
    ].join('\n'),
  },

  // ── Karpooradi Taila ──
  {
    slug:          'karpooradi-taila',
    name:          'Karpooradi Taila',
    sanskritName:  'कर्पूराद तैल',
    category:      'taila',
    classicalText: 'Bhaisajya Ratnavali; Sahasra Kalpadruma',
    ingredients: [
      'Camphor (कर्पूर, Karpura — Cinnamomum camphora)',
      'Wintergreen oil (Gaultheria procumbens)',
      'Sesame oil (Sesamum indicum)',
      'Menthol (from Mentha piperita)',
    ],
    primaryUses: [
      'Muscle pain relief',
      'Spasm reduction',
      'Joint stiffness',
      'Neuralgia',
      'Headache',
    ],
    typicalDose:       '5–10 ml massage 2–3 times daily (or as directed by a qualified practitioner).',
    contraindications: 'Avoid on broken skin; not for sensitive skin without dilution. External use only.',
    availability:      'widely available',
    description: [
      'Karpooradi Taila is a classical aromatic pain-relieving oil formulation combining camphor with cooling and analgesic constituents. Applied topically for acute musculoskeletal pain and inflammation.',
      '',
      'Classical source: Bhaisajya Ratnavali (Govind Das, ~19th century) and Sahasra Kalpadruma. Reference: https://ask-ayurveda.com/wiki/article/karpooradi-taila',
      '',
      'Preparation (traditional): aromatic oil blend with camphor and cooling herbs, prepared in a sesame-oil base.',
    ].join('\n'),
  },

  // ── Chandanasava ──
  {
    slug:          'chandanasava',
    name:          'Chandanasava',
    sanskritName:  'चंदनासव',
    category:      'asava',
    classicalText: 'Sahasrayogam; Bhaisajya Ratnavali',
    ingredients: [
      'Sandalwood (चंदन, Chandana — Santalum album)',
      'Mango (आम, Amra — Mangifera indica)',
      'Cardamom (इला, Ela — Elettaria cardamomum)',
      'Fermented base (किण्व)',
    ],
    primaryUses: [
      'Fever management',
      'Cooling support',
      'Urinary health',
      'Inflammation reduction',
      'Digestive support',
    ],
    typicalDose:       '15–30 ml twice daily with equal water, after meals (or as directed by a qualified practitioner).',
    contraindications: 'Avoid in pregnancy; use cautiously in low Agni (weak digestive fire). Consult a qualified Ayurveda physician before use.',
    availability:      'widely available',
    description: [
      'Chandanasava is a classical fermented Ayurvedic preparation (asava) built on sandalwood as the primary dravya. The fermentation process (~30–45 days traditionally) improves stability and bioavailability of the herbal constituents.',
      '',
      'Classical source: Sahasrayogam and Bhaisajya Ratnavali (medieval–19th century). Reference: https://ask-ayurveda.com/wiki/article/chandanasava',
      '',
      'Preparation (traditional): fermented asava using sandalwood and supporting cooling herbs; excellent summer tonic due to sheeta-virya (cold potency).',
    ].join('\n'),
  },

  // ── Agasthya Rasayanam ──
  {
    slug:          'agasthya-rasayanam',
    name:          'Agasthya Rasayanam',
    sanskritName:  'अगस्त्य रसायनम',
    category:      'rasa', // owner-verified: this variant is the mineral-containing (Suvarna Bhasma) preparation
    classicalText: 'Rasendra Chintamani; Bhaisajya Ratnavali',
    ingredients: [
      'Gold ash (सुवर्ण भस्म, Suvarna Bhasma — Aurum metallicum, classically-processed)',
      'Guduchi (गुडुची, Tinospora cordifolia)',
      'Amalaki (आमलकी, Phyllanthus emblica)',
      'Haritaki (हरीतकी, Terminalia chebula)',
    ],
    primaryUses: [
      'Chronic fatigue',
      'Immune enhancement',
      'Cognitive support',
      'Memory sharpening',
      'Rejuvenation',
    ],
    typicalDose:       '500 mg – 1 gram twice daily with warm milk (or as directed by a qualified practitioner).',
    contraindications: 'Not for acute fevers; avoid during heavy menstruation. Contains classically-processed gold — dispense only under qualified Ayurveda physician supervision.',
    availability:      'specialty stores',
    description: [
      'Agasthya Rasayanam is a classical rasayana (rejuvenation) formula named after the sage Agastya. This variant is a rasashastra preparation combining classically-processed Suvarna Bhasma (gold ash) with the tridoshahara triphala framework of Amalaki and Haritaki, supported by Guduchi as a tridoshahara Rasayana per Charaka.',
      '',
      'Classical source: Rasendra Chintamani (Ramachandra, ~12th century) and Bhaisajya Ratnavali (Govind Das, ~19th century). Reference: https://ask-ayurveda.com/wiki/article/agastya-rasayanam',
      '',
      'Note: Suvarna Bhasma must undergo full Shodhana + Marana per Rasashastra protocols before use. Bhasma Pariksha (Varitara, Rekhapurnatva, Nishchandratva) confirms proper incineration. Preparations from unlicensed sources are unsafe.',
    ].join('\n'),
  },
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
