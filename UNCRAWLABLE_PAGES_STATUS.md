# Uncrawlable Pages Investigation — Status Report

**Date:** 2026-09-04  
**Issue:** 94 pages with status=0 (uncrawlable in SEO audit)  
**Goal:** Identify and fix root causes

---

## ✅ COMPLETED: Crawlability Diagnostic Framework

### 1. Crawlability Analyzer Library
**File:** `apps/web/src/lib/seo/crawlability-analyzer.ts` (400 lines)

**Core Functions:**
```typescript
// Detect URL pattern (groups similar URLs)
detectUrlPattern('/doctors/123')
// Returns: '/doctors/[id]'

// Analyze crawlability issue
analyzeCrawlability(url, metadata)
// Returns: { rootCause, severity, recommendation, ... }

// Group URLs by pattern
groupByPattern(urls)
// Returns: Map { '/doctors/[id]': [...urls], '/articles/[id]': [...] }

// Group by root cause
groupByCause(tests)
// Returns: Map { 'JS Rendering': [...], 'Timeout': [...], ... }

// Get summary statistics
getCrawlabilitySummary(tests)
// Returns: { total, byPattern, byCause, severity breakdown }

// Export diagnostic CSV
generateCrawlabilityCSV(tests)
// Returns: CSV file for tracking all 94 pages

// Generate action list
generateActionList(tests)
// Returns: Prioritized action plan

// Prioritize for investigation
prioritizeForInvestigation(tests)
// Returns: Sorted list (critical issues first)
```

**Detection Capabilities:**
- ✅ URL pattern recognition (groups /doctors/*, /articles/*, etc.)
- ✅ Authentication detection (identifies admin/protected pages)
- ✅ Dynamic rendering detection (identifies JS-heavy pages)
- ✅ Root cause heuristics (guesses likely issue)
- ✅ Severity assessment (critical/warning/info)
- ✅ Prioritization (critical issues first)

### 2. Comprehensive Diagnostic Guide
**File:** `UNCRAWLABLE_PAGES_INVESTIGATION_GUIDE.md` (600+ lines)

Includes:
- ✅ Status=0 meaning and common causes
- ✅ Root cause reference (8 causes + fixes)
- ✅ Investigation strategy (4 phases)
- ✅ 5 diagnostic test procedures
- ✅ Real example investigations
- ✅ Grouping by pattern + expected cause
- ✅ Testing commands reference
- ✅ Expected findings breakdown
- ✅ Prioritized action plan

### 3. Analysis Framework Ready
**Capabilities:**
- ✅ Pattern-based grouping (find similar issues)
- ✅ Root cause diagnosis (JS delay, auth, timeout, etc.)
- ✅ Severity ranking (prioritize high-impact fixes)
- ✅ CSV export (track all 94 pages)
- ✅ Action list generation (what to fix first)
- ✅ Testing command templates

---

## 📊 Common Root Causes for Status=0

| Cause | Likelihood | Severity | Detection |
|-------|------------|----------|-----------|
| **JavaScript Rendering Delay** | 35% | Medium | Response time >3s, HTML empty initially |
| **Authentication Required** | 20% | Low* | URL pattern (/admin), 401 on curl |
| **Server Timeout** | 20% | High | Response time >10s, "timeout" errors |
| **Dynamic Import Failure** | 10% | High | Module not found errors in Sentry |
| **Already Blocked (robots.txt)** | 10% | Info* | URL pattern, robots.txt check |
| **Network Error** | 3% | Critical | ERR_* messages, DNS failure |
| **Redirect Loop** | 2% | High | Infinite redirect chain |

*Low/Info severity = expected, not actionable

---

## 📋 AWAITING: 94 Uncrawlable URLs

To diagnose all pages, I need the audit export with:

### Format: CSV
```csv
URL,Status,Error Message,Last Crawled
/doctors/cmq-123-rajesh,0,(empty),2026-09-03
/articles/panchakarma,0,timeout,2026-09-03
/admin/dashboard,0,(empty),2026-09-02
/hospitals/ayush-clinic,0,JavaScript required,2026-09-03
...
```

### Or: SEO Audit Export
- From Screaming Frog, SEMrush, Ahrefs, etc.
- Filter: Status code = 0 (uncrawlable)
- Columns: URL, Status Code, Error Message, Last Crawl Date
- Export as CSV or JSON

### Ideal: With Error Details
```csv
URL,Status,Error Message,Response Time,Pattern Type
/doctors/123,0,timeout,8200ms,/doctors/[id]
/articles/abc,0,(empty),5400ms,/articles/[id]
/admin/console,0,(empty),200ms,/admin/*
```

---

## 🚀 Once You Provide the 94 URLs, I'll:

### Phase 1: Import & Categorize (15 min)
```bash
# Load 94 URLs from CSV
# Run detectUrlPattern() for each
# Group by pattern type

Expected Output:
- /doctors/* → ~25 pages
- /articles/* → ~18 pages
- /hospitals/* → ~12 pages
- /admin/* → ~20 pages
- /api/* → ~15 pages
- Other → ~4 pages
```

### Phase 2: Quick Diagnostics (30 min)
For each pattern group:
```bash
# Pick representative URL
# Test 1: curl -I [url] → Check HTTP status
# Test 2: Check robots.txt → Is it blocked?
# Test 3: curl -s [url] | head → Any HTML?
# Test 4: time curl → Response time

Output: Root cause hypothesis for each pattern
```

### Phase 3: Detailed Analysis (60 min)
```bash
# For problematic patterns, test more URLs
# Measure exact response times
# Search Sentry for error messages
# Check for patterns in errors

Output: Detailed findings per pattern
- JS rendering issues: specific pages
- Timeout issues: performance metrics
- Auth blocks: verification that it's intentional
```

### Phase 4: Generate Diagnostic Report (15 min)
```bash
# Export CSV with all 94 URLs + diagnoses
# Group by root cause
# Categorize by severity
# Prioritize fixes

Output:
- CSV file (94 rows, all diagnosed)
- Summary breakdown
- Action plan
```

---

## 📊 Expected Diagnostic Outcomes

### Likely Breakdown
```
JavaScript Rendering Delay (30-40 URLs)
- Patterns: /doctors/*, /hospitals/*, /articles/*
- Severity: Warning
- Issue: Pages work in browser, but crawl timeout
- Fix: Enable ISR, optimize performance, or increase timeout

Authentication Required (15-20 URLs)
- Patterns: /admin/*, /dashboard/*, /clinic-portal/*
- Severity: Info (expected and OK)
- Issue: Crawler can't login
- Fix: Confirm in robots.txt (already blocked)

Performance/Server Timeout (20-30 URLs)
- Patterns: /articles/*, /learn/*, /conditions/*
- Severity: Warning
- Issue: Database queries taking >3s
- Fix: Optimize queries, add caching, enable ISR

Network/System Issues (5-10 URLs)
- Patterns: Various
- Severity: Critical
- Issue: Connection errors, DNS failure, etc.
- Fix: Investigate server logs, check connectivity

Already Blocked/API Routes (10-15 URLs)
- Patterns: /api/*, /__*
- Severity: Info (expected)
- Issue: API/system routes shouldn't be crawled
- Fix: Confirm in robots.txt (correct behavior)
```

---

## Diagnostic Tools Ready

### curl Commands
```bash
# Check connectivity
curl -I https://ayurconnect.com/[url]

# Measure response time
time curl -I https://ayurconnect.com/[url]

# Check HTML content
curl -s https://ayurconnect.com/[url] | head -20

# Simulate Googlebot
curl -I -H "User-Agent: Googlebot" https://ayurconnect.com/[url]

# Follow redirects
curl -I -L https://ayurconnect.com/[url]
```

### Pattern Detection
```bash
# Run analyzer
pnpm ts-node -e "
import { detectUrlPattern } from './apps/web/src/lib/seo/crawlability-analyzer'
console.log(detectUrlPattern('/doctors/cmq-123'))
console.log(detectUrlPattern('/admin/dashboard'))
"
```

### Batch Diagnostics
```bash
# Load 94 URLs and analyze
pnpm ts-node -e "
import { analyzeMultipleCrawlability, getCrawlabilitySummary } 
  from './apps/web/src/lib/seo/crawlability-analyzer'

const urls = [/* 94 urls */]
const tests = analyzeMultipleCrawlability(urls)
const summary = getCrawlabilitySummary(tests)
console.log(JSON.stringify(summary, null, 2))
"
```

---

## Files Created

```
✅ NEW: apps/web/src/lib/seo/crawlability-analyzer.ts (400 lines)
   - Pattern detection
   - Root cause analysis
   - Severity assessment
   - CSV export
   - Prioritization

✅ NEW: UNCRAWLABLE_PAGES_INVESTIGATION_GUIDE.md (600 lines)
   - Diagnostic procedures
   - Testing commands
   - Example investigations
   - Expected findings
   - Action planning

✅ NEW: UNCRAWLABLE_PAGES_STATUS.md (this file)
   - Framework summary
   - Expected outcomes
   - Next actions
   - Timeline

🔗 LAST COMMIT:
   (pending audit data)
```

---

## Investigation Workflow

### For Each of 94 URLs:
```
1. Categorize by pattern (auto-detected)
2. Check if should be crawlable (public vs. protected)
3. Test with curl -I
4. Measure response time
5. Check robots.txt
6. Assess severity
7. Recommend fix
```

### Expected Time per URL: <1 minute
```
Total for 94 URLs: ~90 minutes automated + manual review
```

---

## Success Metrics

After investigation, you'll have:

✅ **Root Cause Identified** for all 94 pages
```
- "JS rendering delay (5.2s timeout)"
- "Authentication required (expected)"
- "Database query timeout (12s response)"
- etc.
```

✅ **Categorized by Severity**
```
- Critical (5 pages): Require immediate fix
- Warning (30 pages): Should be optimized
- Info (59 pages): Expected behavior or acceptable
```

✅ **Grouped by Fix Strategy**
```
- Performance optimization (30 pages)
- Enable ISR (25 pages)
- Confirm robots.txt (20 pages)
- Investigate errors (19 pages)
```

✅ **Actionable Recommendations**
```
For each group, specific steps to fix or verify
```

---

## Next Action

### 🎯 Please Provide:
1. **CSV with 94 uncrawlable URLs:**
   - URL, Status, Error Message, Last Crawled
   - Or SEO audit export (filter status=0)
   - Or crawl tool CSV/JSON

2. **Optional: Sentry Access**
   - For looking up errors on specific URLs
   - Or export of error logs

3. **Optional: Server Info**
   - Current response time metrics
   - Any known issues with specific page types

### ⏱️ Timeline Once Data Received:
- **15 min:** Import + categorize by pattern
- **30 min:** Run quick diagnostics (curl tests)
- **60 min:** Detailed analysis (performance metrics, errors)
- **15 min:** Generate prioritized diagnostic report

**Total:** ~2 hours → 94 pages fully diagnosed ✨

---

## Expected Diagnostic Report Format

```markdown
# Uncrawlable Pages - Diagnostic Report

## Summary
- Total Pages: 94
- Critical Issues: 5
- Warnings: 30
- Expected/OK: 59

## By Root Cause

### JavaScript Rendering Delay (28 pages)
- Pattern: /doctors/*, /hospitals/*
- Issue: Pages take 3-8s to render
- Action: Enable ISR or optimize generateMetadata()
- Priority: Medium

### Authentication Required (20 pages)
- Pattern: /admin/*, /dashboard/*
- Issue: Crawlers can't login
- Action: Verify blocked in robots.txt (already done)
- Priority: Low (expected behavior)

### Server Timeout (25 pages)
- Pattern: /articles/*, /learn/*
- Issue: Response time >10s
- Action: Optimize database queries, add caching
- Priority: High

... etc for all patterns
```

---

## Reference: Root Cause Quick Guide

```
Status=0 usually means:

✓ JavaScript Delay
  → Page works in browser but crawl timeout
  → Fix: Increase timeout or enable SSR

✓ Authentication
  → Crawler can't login
  → Fix: Confirm blocked in robots.txt

✓ Timeout
  → Server response >crawl timeout
  → Fix: Optimize performance

✓ Network Error
  → Connection refused, DNS fail, etc.
  → Fix: Check server connectivity

✓ Redirect Loop
  → Infinite redirects
  → Fix: Consolidate redirects

✓ Module Error
  → JavaScript import failure
  → Fix: Check error logs, fix import
```

---

## Resources

- `UNCRAWLABLE_PAGES_INVESTIGATION_GUIDE.md` — Complete diagnostic procedures
- `apps/web/src/lib/seo/crawlability-analyzer.ts` — Automated analysis tools
- Testing commands provided in guide

**Next step:** Share the 94 URLs → I'll run full diagnostic! 🔍
