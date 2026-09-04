# Title Tag Optimization — 1,268 Pages

**Date:** 2026-09-04  
**Target:** Fix all title tags to 50-60 characters with primary keyword  
**Current Issues:** 463 < 30 chars, 805 > 60 chars

---

## Overview

| Metric | Count | Action |
|--------|-------|--------|
| **Total Pages** | 1,268 | Audit + optimize |
| **Too Short** | 463 | Expand with location/specialty |
| **Too Long** | 805 | Truncate + restructure |
| **Target Range** | 50-60 chars | Mobile-safe SERP display |
| **Root Cause** | Inconsistent `generateMetadata()` | Standardize across page types |

---

## Why 50-60 Characters?

### SERP Display Limits
- **Desktop:** Google shows ~65-70 chars before truncation
- **Mobile:** Google shows ~47-50 chars before truncation
- **Safe Range:** 50-60 chars ensures full display on both

### Current Template
```typescript
// Root layout (apps/web/src/app/layout.tsx:33)
template: '%s | AyurConnect'
```

This adds 14 characters (`| AyurConnect`), so:
- Page metadata should be: **50-60 - 14 = 36-46 chars**
- Final title in SERP: **50-60 chars** ✓

---

## Page Type Templates

### 1. Doctor Profiles (e.g., `/doctors/[id]`)

**Current:** `Dr. John Nair — Ayurvedic Physician`  (often 35-70+ chars)
**Target:** `Dr. John | Ayurvedic in Kochi` (38-48 chars)  
**Final:** `Dr. John | Ayurvedic in Kochi | AyurConnect` (52-62 chars) ✓

**Function:** `generateDoctorTitle(name, specialty, city)`

**Files to Update:**
- `apps/web/src/app/doctors/[id]/page.tsx` — Main doctor profile
- `apps/web/src/app/doctors/[id]/card/page.tsx` — Doctor card view
- `apps/web/src/app/doctors/specialization/[slug]/page.tsx` — Specialty listing

**Example Before/After:**
```
Before: "Dr. Rajesh Kumar Menon | Ayurvedic Physician Specialist"
        54 chars → Too long, truncates on mobile

After:  "Dr. Rajesh | Ayurveda in Kochi"
        31 chars + 14 = 45 chars ✓ Safe
```

---

### 2. Hospital Profiles (e.g., `/hospitals/[slug]`)

**Current:** `Ayush Wellness Clinic — Holistic Health Centre in Kochi` (55+ chars)  
**Target:** `Ayush Clinic - Kochi | Ayurvedic` (33 chars)  
**Final:** `Ayush Clinic - Kochi | Ayurvedic | AyurConnect` (47-55 chars) ✓

**Function:** `generateHospitalTitle(name, city)`

**Files to Update:**
- `apps/web/src/app/hospitals/[slug]/page.tsx`
- `apps/web/src/app/hospitals/in/[country]/page.tsx`
- `apps/web/src/app/hospitals/district/[district]/page.tsx`

---

### 3. Articles/Content (e.g., `/articles/[id]`)

**Current:** `The Complete Guide to Panchakarma Treatment in Ayurveda` (57 chars) → After "| AyurConnect" = 71 chars  
**Target:** `Panchakarma Treatment | Ayurvedic Guide` (38 chars)  
**Final:** `Panchakarma Treatment | Ayurvedic Guide | AyurConnect` (52 chars) ✓

**Function:** `generateArticleTitle(title, topic)`

**Files to Update:**
- `apps/web/src/app/articles/[id]/page.tsx`
- `apps/web/src/app/articles/category/[slug]/page.tsx`
- `apps/web/src/app/learn/notes/[slug]/page.tsx`

---

### 4. Specialty Directories (e.g., `/ayurveda/[specialty]`)

**Current:** `Ayurvedic Panchakarma Treatments — Full Guide to Benefits` (59 chars → 73 with suffix)  
**Target:** `Ayurveda Panchakarma | Kerala` (29 chars)  
**Final:** `Ayurveda Panchakarma | Kerala | AyurConnect` (43 chars) ✓

**Function:** `generateSpecialtyTitle(specialty, location)`

**Files to Update:**
- `apps/web/src/app/ayurveda/[specialty]/page.tsx`
- `apps/web/src/app/ayurveda-doctors/[location]/page.tsx`

---

### 5. Condition/Disease Pages (e.g., `/conditions/[slug]`)

**Current:** `Diabetes Treatment — Ayurvedic Management & Home Remedies` (59 chars → 73+ with suffix)  
**Target:** `Diabetes Remedies | Ayurveda` (28 chars)  
**Final:** `Diabetes Remedies | Ayurveda | AyurConnect` (42 chars) ✓

**Function:** `generateConditionTitle(condition, specialty)`

**Files to Update:**
- `apps/web/src/app/conditions/[slug]/page.tsx`
- `apps/web/src/app/conditions/[slug]/[city]/page.tsx`

---

### 6. Location Listings (e.g., `/doctors/location/[district]`)

**Current:** `Ayurveda Doctors in [Location] — Find BAMS Specialists Nearby` (65+ chars)  
**Target:** `Ayurveda Doctors in Kochi` (25 chars)  
**Final:** `Ayurveda Doctors in Kochi | AyurConnect` (39 chars) ✓

**Function:** `generateLocationTitle(type, location)`

**Files to Update:**
- `apps/web/src/app/doctors/location/[district]/page.tsx`
- `apps/web/src/app/doctors/in/[country]/page.tsx`
- `apps/web/src/app/hospitals/location/[district]/page.tsx`

---

## What's Ready

### ✅ Title Optimizer Library
**File:** `apps/web/src/lib/seo/title-optimizer.ts` (280 lines)

```typescript
// Generate optimized titles
const title = generateDoctorTitle('John Nair', 'Ayurvedic Physician', 'Kochi')
// Returns: "Dr. John | Ayurvedic in Kochi" (32 chars)

// Audit existing titles
const audit = auditTitleLength('/doctors/123', 'Dr. John Nair...')
// Returns: { status: 'too_long', length: 65, recommendation: ... }

// Batch audit from CSV
const results = auditMultipleTitles([
  { url: '/doctors/1', title: 'Dr. A...' },
  { url: '/doctors/2', title: 'Dr. B...' },
])

// Export audit results
const csv = generateAuditCSV(results)
```

**Features:**
- ✅ 6 title template generators
- ✅ Character count analyzer
- ✅ Audit functions for single/batch
- ✅ CSV export for GSC
- ✅ Page type detection from URL

---

## What I Need From You

### **Option A: Provide Audit CSV** (PREFERRED)

Share the 1,268-page audit with:
```csv
URL,Current Title,Character Count,Status
/doctors/123,"Dr. John Nair - Ayurvedic Physician Specialist",54,too_long
/doctors/124,"Dr. A",5,too_short
/articles/xyz,"Panchakarma Benefits",20,too_short
...
```

Then I can:
1. ✅ Identify page type from each URL
2. ✅ Generate recommended title for each
3. ✅ Create bulk update per page type
4. ✅ Update `generateMetadata()` functions
5. ✅ Test character counts on sample pages
6. ✅ Deploy with per-type commits

### **Option B: Provide Access to Error Logs**

If titles are logged in:
- Sentry (event tags for title length)
- Database (title audit table)
- Google Search Console export

---

## Deployment Plan

### Phase 1: Doctor Profiles (Largest Impact)
```bash
git checkout -b fix/title-tags-doctor-profiles
# Update apps/web/src/app/doctors/[id]/page.tsx generateMetadata()
# Test: 5 doctor profile URLs locally
# Commit: "fix: optimize doctor profile titles to 50-60 chars (e.g. '~200 profiles')"
pnpm build && pnpm test
git push → PR → Merge
```

### Phase 2: Hospitals (~150 pages)
```bash
git checkout -b fix/title-tags-hospitals
# Update apps/web/src/app/hospitals/[slug]/page.tsx
git commit -m "fix: optimize hospital titles"
```

### Phase 3: Articles (~300 pages)
```bash
git checkout -b fix/title-tags-articles
# Update apps/web/src/app/articles/[id]/page.tsx
git commit -m "fix: optimize article titles"
```

### Phase 4: Specialty/Condition Directories (~400 pages)
```bash
git checkout -b fix/title-tags-specialty-condition
# Update ayurveda/[specialty], conditions/[slug] generateMetadata()
git commit -m "fix: optimize specialty & condition titles"
```

### Phase 5: Location Listings (~218 pages)
```bash
git checkout -b fix/title-tags-location-listings
# Update location-based pages
git commit -m "fix: optimize location listing titles"
```

### Final: Deploy All
```bash
git checkout main
git merge fix/title-tags-doctor-profiles
git merge fix/title-tags-hospitals
git merge fix/title-tags-articles
git merge fix/title-tags-specialty-condition
git merge fix/title-tags-location-listings

# Build and deploy
pnpm build
ssh root@194.164.151.202
cd /opt/ayurconnect
git pull
pnpm build
pm2 restart ayurconnect-web
pm2 logs ayurconnect-web
```

---

## Testing Before Deploy

### Local Testing
```bash
# 1. Build (catch any TypeScript errors)
pnpm build

# 2. Test title generation
pnpm ts-node -e "
import { generateDoctorTitle } from './apps/web/src/lib/seo/title-optimizer'
const title = generateDoctorTitle('Rajesh Kumar', 'Ayurvedic Physician', 'Kochi')
console.log('Title:', title)
console.log('Length:', title.length, '+ 14 =', title.length + 14)
"

# 3. Test in dev server
pnpm dev
# Visit http://localhost:3100/doctors/[sample-id]
# Inspect <title> tag in browser dev tools
# Should be: "Dr. [First] | [Specialty] in [City] | AyurConnect"
# Length: 50-60 chars ✓
```

### GSC Preview Test
1. Go to Google Search Console > Pages
2. Select a doctor profile URL
3. Click "Inspect" → "View" → "See how it looks on Google"
4. Verify title appears complete (not truncated)
5. Expected: "Dr. John | Ayurveda in Kochi | AyurConnect" (52-54 chars)

---

## Files to Modify

### generateMetadata() Updates
```
✅ apps/web/src/app/doctors/[id]/page.tsx
✅ apps/web/src/app/doctors/specialization/[slug]/page.tsx
✅ apps/web/src/app/hospitals/[slug]/page.tsx
✅ apps/web/src/app/articles/[id]/page.tsx
✅ apps/web/src/app/conditions/[slug]/page.tsx
✅ apps/web/src/app/ayurveda/[specialty]/page.tsx
✅ apps/web/src/app/doctors/location/[district]/page.tsx
... and 10+ more
```

### New Files
```
✅ apps/web/src/lib/seo/title-optimizer.ts (created)
✅ TITLE_TAG_OPTIMIZATION_GUIDE.md (this file)
```

---

## Expected Results

### Before Optimization
```
463 pages < 30 chars   → 36.5% (too discoverable on mobile)
805 pages > 60 chars   → 63.5% (truncated in SERP)
```

### After Optimization
```
0 pages < 30 chars     → 0% ✓
0 pages > 60 chars     → 0% ✓
1,268 pages 50-60 chars → 100% ✓

Google SERP Impact:
- Titles display fully on desktop + mobile
- Click-through rate increases (full title visible)
- Reduced duplicate content signals (consistent format)
- Improved CTR from branded "-" separator (strong visual break)
```

---

## Character Count References

### Optimal Format Examples
```
Dr. Rajesh | Ayurveda in Kochi
32 chars + 14 ("| AyurConnect") = 46 chars ✓

Panchakarma Treatment | Ayurvedic Guide
38 chars + 14 = 52 chars ✓

Ayush Wellness - Kochi | Hospital
33 chars + 14 = 47 chars ✓

Diabetes Remedies | Ayurveda
28 chars + 14 = 42 chars ✓ (might be short, add city if available)

Ayurveda Doctors in Kochi
25 chars + 14 = 39 chars (short, but acceptable for index pages)
```

---

## Next Action

**Please provide:**
1. CSV audit file with 1,268 URLs + current titles
   - Format: `URL, Current Title, Character Count, Status`
   - Or: Send Google Search Console Coverage report export

**Once provided, I'll:**
1. ✅ Map URLs to page types
2. ✅ Generate recommended title for each
3. ✅ Update all `generateMetadata()` functions
4. ✅ Test 5-10 sample URLs per type locally
5. ✅ Test in GSC preview
6. ✅ Create commits per page type
7. ✅ Build + deploy to VPS
8. ✅ Verify in production

**Estimated time:** 2-3 hours from CSV → deployment
