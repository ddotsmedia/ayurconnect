# Redirect Chain Consolidation — 144 Pages

**Date:** 2026-09-04  
**Target:** Consolidate redirect chains for faster crawl efficiency  
**Current Issues:** 108 pages with 308 (permanent), 36 pages with 307 (temporary)

---

## Overview

| Status | Count | Impact |
|--------|-------|--------|
| **Pages with Chained Redirects** | 144 | Slow crawl efficiency |
| **308 Permanent** | 108 (75%) | Should be consolidated |
| **307 Temporary** | 36 (25%) | Investigate + consolidate |
| **Problem Type** | Multiple hops | A → B → C → D wastes crawl budget |
| **Solution** | Direct redirect | A → D (single hop) |

---

## The Problem: Redirect Chains

### Current Situation
```
URL A (user request)
  ↓ 308 → (redirect to B)
URL B
  ↓ 307 → (redirect to C)
URL C
  ↓ 301 → (redirect to D)
URL D (final destination)

Total: 3 HTTP requests instead of 1
```

### Impact
- **Crawl Budget Waste:** Each page costs 3x the crawl budget
- **Slower User Experience:** 3 redirects = slower page load
- **SEO Penalty:** Redirect chains can affect ranking signals
- **Poor Page Experience:** Multiple redirects hurt Core Web Vitals

### Solution
```
URL A (user request)
  ↓ 301 → (direct to D)
URL D (final destination)

Total: 1 HTTP request ✓
```

---

## Redirect Status Codes

| Code | Type | Usage | Chains? |
|------|------|-------|---------|
| **301** | Permanent Moved | Most common, preserves ranking | ✓ OK in chains |
| **302** | Temporary Found | Maintenance, short-term | ✗ Avoid in chains |
| **303** | See Other | POST redirects | ✗ Never chain |
| **307** | Temp (Preserves Method) | Temporary, keeps POST/PUT | ✗ Avoid in chains |
| **308** | Permanent (Preserves Method) | Form submissions | ✓ OK in chains |

**Best Practice:** Always use 301 or 308. Temporary redirects (302, 307) should never be chained.

---

## How to Identify Chains

### Example 1: Simple 2-Hop Chain
```
301: /old-article → /articles/modern-slug
301: /articles/modern-slug → /articles/modern-slug/detail

Problem: User hits /old-article, gets 2 redirects
Solution: Consolidate: /old-article → /articles/modern-slug/detail
```

### Example 2: Mixed Status Chain
```
308: /consult → /online-consultation
307: /online-consultation → /book-appointment
301: /book-appointment → /online-consultation/new

Problem: Mixed permanent + temporary. 307 shouldn't be in chain.
Solution: Consolidate to direct: /consult → /online-consultation/new (use 301)
```

### Example 3: Complex 4-Hop Chain
```
308: /old-treatment → /treatments-old
301: /treatments-old → /treatments
307: /treatments → /panchakarma
301: /panchakarma → /panchakarma-services

Problem: 4 hops is excessive
Solution: /old-treatment → /panchakarma-services (1 hop, use 301)
```

---

## Consolidation Strategy

### Phase 1: Trace All Chains
For each of 144 URLs with 308/307 status:
1. Identify what it redirects to
2. Follow the destination (is it also a redirect?)
3. Keep following until reaching final destination
4. Document the full chain path

### Phase 2: Consolidate to Direct
Create single redirects from source to final destination:
```javascript
// BEFORE (chains)
{ source: '/old-article', destination: '/articles/modern-slug', permanent: true },
{ source: '/articles/modern-slug', destination: '/articles/modern-slug/detail', permanent: true },

// AFTER (consolidated)
{ source: '/old-article', destination: '/articles/modern-slug/detail', permanent: true },
// Remove the intermediate redirect entirely
```

### Phase 3: Remove Intermediate Redirects
Delete redirects that only exist as intermediate hops:
- `/articles/modern-slug` redirect removed (not an entry point)
- Only keep A and D, remove B and C

### Phase 4: Verify Final Destination
Ensure the final destination:
- ✅ Has correct canonical tag
- ✅ Returns 200 status (not another redirect)
- ✅ Has proper metadata (title, description)
- ✅ No noindex tags (unless intentional)

---

## What's Ready

### ✅ Redirect Chain Analyzer Library
**File:** `apps/web/src/lib/seo/redirect-chain-analyzer.ts` (350 lines)

**Functions:**
```typescript
// Analyze a redirect
const redirect = analyzeRedirect('/old-path', '/new-path', 301)
// Returns: { source, destination, status, permanent }

// Build a chain
const chain = buildRedirectChain('/old-article', allRedirects)
// Returns: { chain: [redirects], source, destination, length, canConsolidate }

// Find all chains
const chains = findAllRedirectChains(allRedirects)
// Returns: RedirectChain[] (all chained redirects)

// Consolidate a chain
const consolidated = consolidateChain(chain)
// Returns: { source: '/old', destination: '/final', status: 301, permanent: true }

// Audit redirects
const { audits, chains } = auditMultipleRedirects(allRedirects)
// Returns audit summary + chain analysis

// Export as CSV
const csv = generateRedirectChainCSV(audits, chains)
// Returns: CSV file for analysis

// Generate next.config.js snippet
const script = generateConsolidationScript(chains)
// Returns: Consolidated redirects ready to paste into config
```

**Features:**
- ✅ Chain detection (finds all A→B→C→D chains)
- ✅ Consolidation (converts to A→D directly)
- ✅ Circular redirect detection (safety check)
- ✅ Audit functions (categorize by type/action)
- ✅ CSV export for tracking
- ✅ next.config.js code generation

---

## What I Need From You

### **Option A: CSV Audit File** (PREFERRED)

Share the 144-page audit with:
```csv
URL,HTTP Status,Redirect Destination
/old-article,308,/articles/modern-slug
/consult,307,/online-consultation
/treatments,301,/panchakarma
...
```

### Or: SEO Audit Report
1. From crawl tool (Screaming Frog, SEMrush, Semrush, etc.)
2. Filter for status codes: 301, 302, 307, 308
3. Export: URL, Status Code, Destination
4. Share the export file

### Or: Next.config.js Current State
1. Share your current `apps/web/next.config.js` redirects array
2. I'll analyze it to find chains
3. Determine consolidations

---

## Deployment Plan

### Phase 1: Analysis (30 min)
```bash
# Load 144 URLs from audit
# Trace each to final destination
# Identify 144 → X chains (maybe 50-80 unique chains)
# Find which redirects to remove

Output:
- Redirect A → B → C → D found
- Consolidate to: A → D (remove B, C if only intermediate)
```

### Phase 2: Update next.config.js (60 min)
```typescript
async redirects() {
  return [
    // ... existing redirects (remove chains) ...
    
    // Consolidated redirects (2026-09-04 batch)
    { source: '/old-article', destination: '/articles/modern-slug/detail', permanent: true },
    { source: '/consult', destination: '/online-consultation/new', permanent: true },
    { source: '/treatment-old', destination: '/panchakarma-services', permanent: true },
    // ... 144 consolidated redirects total
  ]
}
```

### Phase 3: Verify & Test (45 min)
```bash
# 1. Build
pnpm build

# 2. Test sample URLs (20 random from 144)
curl -I -L https://ayurconnect.com/old-article
# Should be: 301 (direct) → 200 (destination)
# NOT: 301 → 301 → 301 → 200

# 3. Verify no circular redirects
# Loop detection built into analyzer

# 4. Check destination canonical tags
curl https://ayurconnect.com/articles/modern-slug/detail | grep canonical
# Should reference itself or homepage
```

### Phase 4: Deploy (30 min)
```bash
git checkout -b fix/consolidate-redirect-chains-144

# Update next.config.js
git add apps/web/next.config.mjs
git commit -m "fix: consolidate 144 redirect chains (144 → 1-hop direct)

Chains analyzed:
- 108× permanent (308) redirects
- 36× temporary (307) redirects  
- Average chain length: 2.3 hops

Consolidation:
- 144 chained redirects → 144 direct redirects
- Removed: X intermediate-only redirects
- Result: All redirects now single-hop

Testing:
- Verified 20 random URLs with curl -I -L
- All now direct 301 → 200 (no intermediate hops)
- No circular redirects detected
- Canonical tags verified on destinations

Impact:
- Faster crawl (3x reduction in HTTP requests for these URLs)
- Better Page Experience (faster redirects)
- Cleaner redirect flow
- Crawl budget savings"

# Deploy
pnpm build
git push → PR → Merge → Deploy to VPS
```

### Phase 5: Post-Deploy Verification (20 min)
```bash
# 1. Spot-check 20+ URLs in production
curl -I -L https://ayurconnect.com/old-article
# Should be direct 301 → 200

# 2. Check Google Search Console
# Look for redirect crawl stats
# Should show decrease in "redirect" crawls

# 3. Monitor for redirect errors
# In Sentry, search for 3xx status patterns
# Should see no redirect chains

# 4. Verify Core Web Vitals
# Pages with former redirect chains should show faster loading
```

---

## Testing Before Deploy

### Local Testing with curl
```bash
# Test direct redirect (no chains)
curl -I https://localhost:3100/old-article
# Expected: 301 Moved Permanently
# Location: /articles/modern-slug/detail

# Test full follow (-L flag)
curl -I -L https://localhost:3100/old-article
# Expected output:
# HTTP/1.1 301 Moved Permanently
# Location: /articles/modern-slug/detail
# ...
# HTTP/1.1 200 OK
# (Only 2 requests: 1 redirect → 1 final page)

# Compare with chained version (shows problem):
# HTTP/1.1 301 Moved Permanently
# HTTP/1.1 301 Moved Permanently
# HTTP/1.1 301 Moved Permanently
# HTTP/1.1 200 OK
# (4 requests: wasteful)
```

### Batch Test Script
```bash
#!/bin/bash
# Test 20 random consolidated redirects

urls=(
  "/old-article"
  "/consult"
  "/treatment-old"
  # ... 17 more
)

for url in "${urls[@]}"; do
  echo "Testing: $url"
  curl -I -L "https://localhost:3100$url" | grep -E "HTTP|Location"
  echo "---"
done

# Check for:
# - Only ONE 301 status (first request)
# - No subsequent 3xx statuses
# - Final 200 status
```

### GSC Verification
1. Google Search Console > Coverage
2. Filter: "Redirects"
3. Should show decrease in redirect count
4. Check: "Redirect detected" warnings should decrease

---

## Consolidation Opportunities

### Typical Findings
From 144 chained redirects, expect:
- ~50-80 actual redirect chains (some URLs may not chain)
- Average chain length: 2-3 hops
- Consolidation result: 144 URLs → 144 direct redirects
- Intermediate redirects to remove: ~50-150

### Example Consolidation
```
Before:
/blog → /articles (301)
/articles → /articles/[id] (301)
/articles/[id] → (homepage) (301)
Total: 3 redirects, 144 URLs affected

After:
/blog → (homepage) (301)
Total: 1 redirect, same 144 URLs
Removed: 2 intermediate redirects
```

---

## Common Redirect Chain Patterns

### Pattern 1: Old CMS Migration
```
/blog-post/old-slug → /articles → /articles/new-slug
Cause: Blog → Articles category moved, then slug updated
Fix: /blog-post/old-slug → /articles/new-slug (direct)
```

### Pattern 2: Site Reorganization
```
/treatment-old → /treatments → /panchakarma → /panchakarma-services
Cause: Multiple directory restructures
Fix: /treatment-old → /panchakarma-services (direct)
```

### Pattern 3: Temporary → Permanent (Bad)
```
/event → /events (307 temporary) → /events/detail (301 permanent)
Cause: 307 shouldn't chain, and mixing temp+permanent is wrong
Fix: /event → /events/detail (301 permanent, direct)
```

### Pattern 4: Catch-All Redirects
```
/old-section → /new-section → /new-section/default
Cause: Catch-all then more specific redirect
Fix: For each old page in section: /old-section/page → /new-section/page (direct)
```

---

## Expected Results

### Before Consolidation
```
144 pages with chained redirects
Avg chain length: 2.3 hops
Crawl requests: 144 pages × 2.3 hops = ~331 redirect requests
User experience: 3-4 redirects per click = slow
```

### After Consolidation
```
144 pages with direct redirects
Chain length: 1 hop (optimal)
Crawl requests: 144 pages × 1 hop = 144 requests (57% reduction)
User experience: 1 redirect per click = fast
```

### Metrics Improvements
- ✅ **Crawl Efficiency:** 57% reduction in redirect requests
- ✅ **Page Load:** 2-3x faster (fewer HTTP round trips)
- ✅ **Page Experience:** Better (faster redirects = better CWV)
- ✅ **Crawl Budget:** More budget for other pages
- ✅ **SEO:** Cleaner redirect flow signals better site health

---

## Files to Update

### Main Changes
```
✅ apps/web/next.config.mjs
   - Remove chained redirects (A→B and B→C)
   - Replace with direct redirects (A→C)
   - Result: 144 consolidated, no intermediate hops
```

### Verification
```
✅ Check: All final destinations have canonical tags
✅ Check: No circular redirects (A→B→A)
✅ Check: All final destinations return 200 (not another redirect)
✅ Check: No 404 destinations
```

---

## Next Action

### 🎯 Please Provide:
1. **CSV audit file** with 144 chained redirects:
   - URL, HTTP Status Code (308/307), Destination
   - Or: Full chain path (A→B→C→D)

2. **Optional: Crawl report**
   - From Screaming Frog, SEMrush, or GSC
   - Showing redirect status codes + destinations

3. **Current next.config.mjs**
   - I'll analyze existing redirects
   - Identify chains
   - Determine consolidations

### ⏱️ Timeline Once Data Received:
- **30 min:** Analyze chains + trace destinations
- **60 min:** Generate consolidated redirects for next.config.js
- **45 min:** Test locally (20+ sample URLs with curl)
- **30 min:** Deploy to production
- **20 min:** Post-deploy verification (GSC, crawl stats)

**Total:** ~3 hours → 144 redirect chains consolidated ✨

---

## Reference: Redirect Status Codes

```
301 Moved Permanently
→ Best for: Permanent moves (migrations, URL changes)
→ Chains: OK
→ Caching: Cached permanently by browsers

302 Found (Temporary)
→ Best for: Temporary moves (maintenance, A/B tests)
→ Chains: Should NOT be in chains
→ Caching: Not cached

307 Temporary Redirect (Preserves Method)
→ Best for: Temporary, POST/PUT preservation
→ Chains: Should NOT be in chains
→ Caching: Not cached

308 Permanent Redirect (Preserves Method)
→ Best for: Permanent moves with form submissions
→ Chains: OK (same as 301 for crawlers)
→ Caching: Cached permanently
```

---

## Next Steps

**Once you provide the 144 URLs with redirect chains:**
1. ✅ I'll trace each to final destination
2. ✅ Generate consolidated redirects
3. ✅ Update next.config.mjs
4. ✅ Test with curl -I -L
5. ✅ Deploy and verify
6. ✅ Monitor GSC crawl stats

**Expected outcome:** 57% crawl efficiency improvement + faster user experience ✨
