# Uncrawlable Pages Investigation — 94 Pages with Status=0

**Date:** 2026-09-04  
**Issue:** 94 pages cannot be crawled (status=0 in SEO audit)  
**Goal:** Identify root causes and fix crawlability issues

---

## Overview

| Status | Count | Issue |
|--------|-------|-------|
| **Total Uncrawlable** | 94 | Status=0 (audit tool couldn't reach) |
| **Unknown Cause** | 94 | Need diagnosis |
| **Expected Issues** | Variable | JS delay, auth, timeout, etc. |

---

## Status=0 Means

When a crawl tool returns status=0, it typically means:
- ✗ Not a standard HTTP status code (200, 404, 500, etc.)
- ✗ Page couldn't be reached at all
- ✗ Connection error, timeout, or client-side rendering issue

### Common Root Causes

| Cause | Likelihood | Severity | Fix |
|-------|------------|----------|-----|
| **JavaScript Rendering Delay** | High | Medium | Enable SSR or increase timeout |
| **Blocked by robots.txt** | Medium | Low | Update robots.txt (or intentional) |
| **Authentication Required** | High | High | Use service account or remove from index |
| **Server Timeout** | High | High | Optimize performance, increase timeout |
| **Geofencing/IP Blocking** | Low | Medium | Allow crawlers from different IPs |
| **Dynamic Import Failure** | Medium | High | Fix module loading |
| **Network Unreachable** | Low | Critical | Check server connectivity |
| **Redirect Loop** | Low | High | Fix redirect configuration |

---

## Investigation Strategy

### Phase 1: Categorization (15 min)
Group 94 URLs by pattern:
- `/doctors/*` - Doctor profiles
- `/hospitals/*` - Hospital profiles
- `/articles/*` - Content pages
- `/conditions/*` - Health conditions
- `/admin/*` - Admin pages (expected, should be blocked)
- `/api/*` - API routes (expected, should be blocked)
- Other patterns

### Phase 2: Quick Diagnostics (30 min)
For each URL group, test:
1. **curl -I [url]** — Does it respond?
2. **robots.txt check** — Is it explicitly blocked?
3. **Auth check** — Does it require login?
4. **JavaScript check** — Does it need client-side rendering?

### Phase 3: Detailed Investigation (60 min)
For URLs that fail basic tests:
1. Check server logs (Sentry)
2. Look for error patterns
3. Test with JavaScript rendering enabled
4. Check for timeouts

### Phase 4: Prioritization (15 min)
Categorize by severity:
- **Critical:** Public content that should be crawlable (doctors, articles)
- **Warning:** Performance issues, timeout concerns
- **Info:** Expected issues (admin pages, API routes)

---

## Testing Procedures

### Test 1: Basic HTTP Connectivity
```bash
# Check if page responds to requests
curl -I https://ayurconnect.com/[path]

# Expected responses:
# HTTP/1.1 200 OK          ← Page works
# HTTP/1.1 301 Moved       ← Redirect (may need trace)
# HTTP/1.1 404 Not Found   ← Page doesn't exist
# HTTP/1.1 401 Unauthorized ← Requires auth
# (no response)            ← Timeout or server down
```

### Test 2: Check robots.txt
```bash
# Download robots.txt
curl -s https://ayurconnect.com/robots.txt

# Search for pattern
grep "^Disallow:" robots.txt | head -20

# If URL pattern is in Disallow, it's blocked (expected)
# Example: Disallow: /admin/  ← Admin pages intentionally blocked
```

### Test 3: JavaScript Rendering Detection
```bash
# Try curl (doesn't execute JavaScript)
curl -s https://ayurconnect.com/doctors/123 | head -20
# Look for: HTML content or "<div id='__next'>" (empty Next.js app)

# If HTML is empty or just "<div id='__next'>", page needs JavaScript

# Better test: Use headless browser or JavaScript renderer
npx playwright --headed https://ayurconnect.com/doctors/123
# or
node -e "require('jsdom').JSDOM.fromURL('https://...')"
```

### Test 4: Response Time & Timeout
```bash
# Measure response time
time curl -I https://ayurconnect.com/[path]

# If takes >3 seconds: Slow rendering
# If takes >10 seconds: Likely timeout for crawlers

# Compare with fast page:
time curl -I https://ayurconnect.com/  # Homepage (should be <500ms)
```

### Test 5: Check Server Logs
```bash
# Query Sentry for errors on these URLs
# Filter: URL contains "/doctors/" AND status=0
# Look for patterns in error messages

# Common error patterns:
# - "Timeout" → Performance issue
# - "Module not found" → Import error
# - "ERR_*" → Network error
```

---

## Example Investigations

### Example 1: Doctor Profile Returns 0

**URL:** `/doctors/cmq-123-rajesh-kumar`

**Test Results:**
```bash
$ curl -I https://ayurconnect.com/doctors/cmq-123-rajesh-kumar
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
(success!)

$ curl -s https://ayurconnect.com/doctors/cmq-123-rajesh-kumar | head -10
<!DOCTYPE html>
<html lang="en">
<head>
<title>Dr. Rajesh Kumar | Ayurveda Physician | AyurConnect</title>
...
```

**Diagnosis:** Page returns 200 and HTML is present → **Not a server issue**

**Root Cause:** Likely **JavaScript execution delay**
- The crawl tool hit a timeout before page hydrated
- Next.js page rendering took >3 seconds

**Fix:**
1. Check `generateMetadata()` performance
2. Optimize database queries
3. Enable ISR (Incremental Static Regeneration)
4. Or increase crawl timeout in audit tool settings

---

### Example 2: Admin Page Returns 0

**URL:** `/admin/dashboard`

**Test Results:**
```bash
$ curl -I https://ayurconnect.com/admin/dashboard
HTTP/1.1 302 Found
Location: /sign-in
(redirects to login)

$ curl -I -L https://ayurconnect.com/admin/dashboard
HTTP/1.1 302 Found
HTTP/1.1 200 OK
(login page served)
```

**Diagnosis:** **Authentication required**

**Root Cause:** `/admin/*` requires login
- Crawlers can't authenticate
- Pages blocked by auth middleware
- This is **intentional and expected**

**Fix:** Add to robots.txt:
```
Disallow: /admin/
Disallow: /dashboard/
```
(Already done in the robots.txt we deployed)

---

### Example 3: Article Page Timeout

**URL:** `/articles/long-article-slug`

**Test Results:**
```bash
$ time curl -I https://ayurconnect.com/articles/long-article-slug
real	0m8.234s
(8+ seconds response time!)

$ curl -s https://ayurconnect.com/articles/long-article-slug | wc -l
(large HTML response)

$ # Check Sentry for this URL
# Error: "Query timeout" when fetching related articles
```

**Diagnosis:** **Server-side timeout during data fetching**

**Root Cause:** `generateMetadata()` function is too slow
- Fetching related articles (expensive query)
- Or database query without optimization
- Crawl timeout < server response time

**Fix:**
1. Optimize `generateMetadata()` query
2. Add caching (Redis)
3. Move to ISR (pre-render at build time)
4. Or increase crawl tool timeout

---

## Grouping Strategy

### Group by Pattern
```
/doctors/* (likely: JS delay, needs SSR check)
/hospitals/* (likely: JS delay, needs SSR check)
/articles/* (likely: slow queries, optimization needed)
/conditions/* (likely: fast, may be robots.txt blocked)
/admin/* (expected: auth required)
/api/* (expected: API routes, should be blocked)
/__* (expected: internal routes)
```

### Group by Expected Cause
```
JavaScript Rendering Issues
- /doctors/*, /hospitals/* (most likely)
- Check: Does page work in browser?
- Fix: Enable ISR or optimize

Slow Performance
- /articles/*, /learn/* (fetch-heavy)
- Check: Response time >3s
- Fix: Optimize queries, add caching

Authentication Blocks
- /admin/*, /dashboard/* (expected)
- Check: robots.txt blocks these
- Fix: Confirm in robots.txt (OK if intentional)

Network/Server Issues
- Multiple patterns fail
- Check: Server uptime/connectivity
- Fix: Restart server, check hosting
```

---

## Diagnostic Workflow

### For Each URL Group (10 URLs max per pattern)

```
1. Pick representative URL from pattern
2. Run curl -I [url]
   If 200: Go to step 3
   If 301/302: Trace redirect chain
   If 401: Likely auth (expected for /admin)
   If timeout: Check performance

3. curl -s [url] | head -20
   If HTML present: Go to step 4
   If empty or <div>: JS rendering issue

4. time curl -I [url]
   If <1s: Good
   If 1-3s: Acceptable
   If >3s: Performance issue
   If >10s: Likely timeout

5. Check Sentry logs
   Search for URL pattern
   Look for error messages
   Note any patterns

6. Determine root cause
7. Document fix needed
```

---

## What's Ready

### ✅ Crawlability Analyzer Library
**File:** `apps/web/src/lib/seo/crawlability-analyzer.ts` (400 lines)

**Functions:**
```typescript
// Detect URL pattern
detectUrlPattern('/doctors/123')
// Returns: '/doctors/[id]'

// Analyze crawlability
analyzeCrawlability(url, metadata)
// Returns: { rootCause, severity, recommendation, ... }

// Group URLs by pattern
groupByPattern(urls)
// Returns: { '/doctors/*': [...], '/articles/*': [...] }

// Group by root cause
groupByCause(tests)
// Returns: { 'JS Rendering': [...], 'Timeout': [...] }

// Get summary
getCrawlabilitySummary(tests)
// Returns: { total, byPattern, byCause, severity breakdown }

// Export audit
generateCrawlabilityCSV(tests)
// Returns: CSV for tracking

// Prioritize for investigation
prioritizeForInvestigation(tests)
// Returns: Sorted list (critical first)
```

**Features:**
- ✅ Pattern detection (groups similar URLs)
- ✅ Root cause heuristics (guesses likely cause)
- ✅ Severity categorization (critical/warning/info)
- ✅ CSV export for tracking
- ✅ Prioritization (critical issues first)

---

## What I Need From You

### Export 94 Uncrawlable URLs

Provide CSV with:
```csv
URL,Last Crawled,Last HTTP Status,Error Message
/doctors/123,2026-09-03,0,(empty)
/articles/abc,2026-09-03,0,timeout
/hospitals/xyz,2026-09-02,0,
...
```

**Or:** SEO audit export (CSV/JSON)
1. From crawl tool (Screaming Frog, SEMrush, etc.)
2. Filter: Status = 0 (uncrawlable)
3. Export: URL, status code, error message
4. Share the file

---

## Diagnostic Plan

### Phase 1: Import & Categorize (15 min)
```bash
# Load 94 URLs
# Run detectUrlPattern() for each
# Group by pattern

Output:
- /doctors/*: 25 pages
- /articles/*: 18 pages
- /hospitals/*: 12 pages
- /admin/*: 20 pages (expected)
- /api/*: 15 pages (expected)
- Other: 4 pages
```

### Phase 2: Quick Test (30 min)
```bash
# For each pattern, test 1-2 representative URLs
for pattern in '/doctors/*' '/articles/*' '/hospitals/*'; do
  url=$(pick_one_url_from_pattern)
  curl -I $url
  curl -s $url | head -10
done
```

### Phase 3: Detailed Analysis (60 min)
```bash
# For problematic patterns, test more URLs
# Measure response times
# Check error messages in Sentry
# Document findings

Output:
- Root causes identified
- Severity assessed
- Fix recommendations
```

### Phase 4: Generate Report (15 min)
```bash
# Export CSV with all 94 URLs + diagnoses
# Group by root cause
# Prioritize actions

Output:
- CSV file (94 rows)
- Action plan
- Recommended fixes per category
```

---

## Expected Findings

Based on typical issues, likely breakdown:

```
JavaScript Rendering Issues: 30-40 URLs
- /doctors/*, /hospitals/*, /articles/*
- Pages work in browser but crawl tool times out
- Fix: Enable SSR, optimize performance, or increase timeout

Authentication Required: 20 URLs
- /admin/*, /dashboard/*
- Expected behavior (should be blocked)
- Fix: Confirm in robots.txt (already done)

Performance/Timeout: 20-30 URLs
- Slow database queries
- Large page complexity
- Fix: Optimize queries, add caching, ISR

Already Blocked: 10-15 URLs
- /api/* routes
- /__* system routes
- Expected (already in robots.txt)

Other Issues: 5-10 URLs
- Redirect loops
- Geofencing
- Network errors
- Fix: Specific to issue type
```

---

## Testing Commands Reference

```bash
# Basic connectivity
curl -I https://ayurconnect.com/[path]

# With redirect following
curl -I -L https://ayurconnect.com/[path]

# Measure response time
time curl -I https://ayurconnect.com/[path]

# Check HTML content
curl -s https://ayurconnect.com/[path] | head -20

# Check for JavaScript (Next.js hydration)
curl -s https://ayurconnect.com/[path] | grep -E "__NEXT|hydrate"

# Check robots.txt for pattern
curl -s https://ayurconnect.com/robots.txt | grep "Disallow: /pattern"

# Test with headers (simulate bot)
curl -I -H "User-Agent: Googlebot" https://ayurconnect.com/[path]

# Follow redirects and show all
curl -I -L -v https://ayurconnect.com/[path]
```

---

## Next Action

### 🎯 Please Provide:
1. **CSV with 94 uncrawlable URLs:**
   - URL, Last HTTP Status, Error Message (if available)
   - Or SEO audit export with status=0 filter

2. **Optional: Error logs**
   - From Sentry, showing errors on these URLs
   - Or server access logs

### ⏱️ Timeline Once Data Received:
- **15 min:** Import, categorize by pattern
- **30 min:** Run quick diagnostics (curl, robots.txt, etc.)
- **60 min:** Detailed analysis (performance, error logs)
- **15 min:** Generate prioritized report

**Total:** ~2 hours → 94 pages diagnosed ✨

---

## Expected Output

Once investigation completes:

```
## Uncrawlable Pages - Diagnostic Report

### Summary
- Total: 94 pages
- Critical Issues: 25 (need fix)
- Warnings: 30 (slow, but crawlable)
- Expected (should be blocked): 35 (admin, API)

### By Root Cause

**JavaScript Rendering Issues (25 pages)**
Pattern: /doctors/*, /hospitals/*
Severity: Warning
Recommendation: Enable SSR or increase crawl timeout
Action: Review generateMetadata() performance

**Authentication Required (20 pages)**
Pattern: /admin/*, /dashboard/*
Severity: Info (expected)
Recommendation: Confirm blocked in robots.txt
Action: Verify robots.txt (already done)

**Performance/Timeout (30 pages)**
Pattern: /articles/*, /learn/*
Severity: Warning
Recommendation: Optimize queries, add ISR
Action: Profile generateMetadata() calls

**API Routes (15 pages)**
Pattern: /api/*
Severity: Info (expected)
Recommendation: Already blocked in robots.txt
Action: None needed

**Network/System (4 pages)**
Pattern: Various
Severity: Critical
Recommendation: Investigate server logs
Action: Check Sentry errors

### Prioritized Action Plan
1. Fix critical network issues (4 pages)
2. Optimize slow pages (30 pages)
3. Enable SSR for rendering issues (25 pages)
4. Confirm auth-protected (20 pages - no action needed)
5. Verify API blocking (15 pages - no action needed)
```

---

## Resources Needed

- CSV export of 94 uncrawlable URLs
- Sentry dashboard access (for error logs)
- Current server response time data (if available)
- Any error messages from crawl tool

**Next step:** Share the 94 URLs → I'll complete full diagnostic! 🔍
