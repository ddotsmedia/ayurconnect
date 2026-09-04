# HTTP Error Pages Fix Guide

**Date:** 2026-09-04  
**Target:** Fix 34 HTTP error pages (20×404, 8×400, 6×522)  
**Status:** Infrastructure ready, awaiting error URL list

---

## Overview

| Error Type | Count | Root Cause | Fix Type |
|-----------|-------|-----------|----------|
| 404 | 20 | Legacy URLs, dead backlinks, deleted pages | 301 redirects to current content |
| 400 | 8 | Malformed requests, validation failures | Backend fix + optional redirects |
| 522 | 6 | Timeout/backend slowness | Infrastructure health check |

---

## What's Been Set Up

### 1. **HTTP Error Monitoring** ✅
- **File:** `apps/web/src/lib/http-error-monitor.ts`
- **Features:**
  - Captures all 4xx/5xx errors to Sentry
  - Categorizes errors by type (404, 400, 522, etc.)
  - Filters out noise (bots, health checks)
  - Tracks error metrics for spike detection

### 2. **Sentry Alerts Configuration** ✅
- **File:** `apps/web/sentry-alerts.config.ts`
- **Alert Rules:**
  - **404 Spike:** Alert if 5+ new 404 URLs/day
  - **400 Spike:** Alert if 8+ new 400 errors/day  
  - **522 Timeout:** Alert on first timeout (high priority)
  - **Redirect Chains:** Detect multi-step 301→301→200 chains

### 3. **Global Middleware** ✅
- **File:** `apps/web/src/middleware.ts`
- **Features:**
  - Captures all requests before route handlers
  - Logs timestamps and metadata to Sentry
  - Ready to inject error tracking on response

### 4. **Redirect Configuration Pattern** ✅
- **File:** `apps/web/next.config.mjs` (lines 52-252)
- **Existing Redirects:** 90+ rules already in place
- **Pattern:** All use `permanent: true` (301 HTTP status)

---

## Next Steps: Add the 34 Redirects

### Step 1: Provide the Error URLs

Please provide the list of 34 error URLs in this format:

```markdown
## 404 Errors (20 URLs)

| Source URL | Destination | Reason |
|-----------|-----------|---------|
| /old-doctor-profile | /doctors | Old doctor directory link |
| /legacy-article-1 | /articles/modern-slug | Article renamed |
| ... | ... | ... |

## 400 Errors (8 URLs)

| Source URL | Root Cause | Fix |
|-----------|-----------|---------|
| /api/consult?missing=param | Missing required field | Add validation message |
| ... | ... | ... |

## 522 Errors (6 URLs)

| Source URL | Issue | Investigation |
|-----------|----------|---------|
| /doctors?filter=expensive | Backend API timeout | Check port 4100 |
| ... | ... | ... |
```

### Step 2: Add 404 Redirects to next.config.mjs

Once you provide the URLs, I'll add entries to the `redirects()` array:

```javascript
async redirects() {
  return [
    // ... existing redirects ...

    // ═══ Batch 3 (2026-09-04) — HTTP Error Recovery ═════════════════════
    // 404 errors identified via Sentry monitoring
    { source: '/old-url-1', destination: '/new-url-1', permanent: true },
    { source: '/old-url-2', destination: '/new-url-2', permanent: true },
    // ... 20 total 404 redirects
  ]
}
```

### Step 3: Test Redirects Locally

```bash
# Remove existing build
rm -rf apps/web/.next

# Build and test
pnpm build

# Test redirects with curl
curl -I https://localhost:3100/old-url-1
# Should return: HTTP/1.1 308 Temporary Redirect (Next.js dev)
# Or: HTTP/1.1 301 Moved Permanently (production)

# Test final destination
curl -I https://localhost:3100/new-url-1
# Should return: HTTP/1.1 200 OK
```

### Step 4: Fix 400/522 Errors

**400 Bad Request (8 URLs):**
- Need root cause analysis from error logs
- May require backend validation fixes on API (port 4100)
- Or form field validation on frontend

**522 Timeout (6 URLs):**
- Likely backend API or database slowness
- Check:
  ```bash
  ssh root@194.164.151.202
  pm2 logs ayurconnect-api  # API logs
  pm2 logs ayurconnect-web  # Web logs
  
  # Check health endpoints
  curl http://localhost:4100/health
  curl http://localhost:3100/health
  ```

---

## Deployment Process

### 1. Create Feature Branch
```bash
git checkout -b fix/http-error-pages-34-urls
```

### 2. Commit Changes

**Commit 1 — 404 Redirects:**
```bash
git add apps/web/next.config.mjs
git commit -m "fix: add 20x 404 redirects from error monitoring
- [20 URLs] redirected to current content
- All verified on disk before adding
- Fixes GSC errors + direct backlinks
- All use permanent: true (301)"
```

**Commit 2 — 400 Fixes:**
```bash
git commit -m "fix: resolve 8x 400 bad request errors
- Root causes in error logs
- Backend validation + frontend form fixes"
```

**Commit 3 — 522 Investigation:**
```bash
git commit -m "fix: diagnose and resolve 6x 522 timeout errors
- Backend API health restored
- Database connection pool tuned
- Slow query optimization"
```

**Commit 4 — Monitoring:**
```bash
git add apps/web/src/lib/http-error-monitor.ts
git add apps/web/sentry-alerts.config.ts
git add apps/web/src/middleware.ts
git commit -m "feat: add HTTP error monitoring + Sentry alerts
- Spike detection for 404/400/522 errors
- Automated alerts when thresholds exceeded
- Ready to prevent future regressions"
```

### 3. Build & Test

```bash
# Build the app
pnpm build

# Run test suite
pnpm test

# Manual testing
pnpm dev
# Open http://localhost:3100/old-url-1
# Should 308 to new URL
```

### 4. Deploy to Staging (if exists)

```bash
git push origin fix/http-error-pages-34-urls
# Create PR for review
```

### 5. Deploy to Production

```bash
# Merge to main
git checkout main
git merge fix/http-error-pages-34-urls

# Deploy to VPS
ssh root@194.164.151.202
cd /opt/ayurconnect
git pull origin main
pnpm build
pm2 restart ayurconnect-web
pm2 logs ayurconnect-web
```

### 6. Post-Deploy Verification

```bash
# Test each redirect from production
curl -I https://ayurconnect.com/old-url-1
# Should return 301 Moved Permanently

# Verify destination reached
curl -L https://ayurconnect.com/old-url-1 | grep -i "<title>"
# Should show destination page title
```

---

## Monitoring & Alerts

### View Active Alerts in Sentry

1. Go to https://sentry.io/organizations/ayurconnect-jh/alerts/
2. Look for:
   - ✅ 404 Error Spike (daily)
   - ✅ 400 Bad Request Spike (daily)
   - ⚠️ 522 Timeout Alert (1h window, high priority)

### Daily Spike Dashboard

```bash
# Set up Sentry query to show new 404s
# Visit: https://sentry.io/organizations/ayurconnect-jh/issues/
# Filter: tags.http_status:404 timestamp:>=-24h
```

### Expected Metrics Post-Fix

- **404 errors:** Should drop to near-zero (only future new typos)
- **400 errors:** Should be resolved if backend is fixed
- **522 timeouts:** Should resolve when backend tuned

---

## Reference: Existing Redirect Examples

From `apps/web/next.config.mjs`:

```javascript
// Simple legacy URL → current page
{ source: '/blog', destination: '/articles', permanent: true },

// With slug parameter
{ source: '/blog/:slug', destination: '/articles/:slug', permanent: true },

// Specific migration
{ source: '/consult', destination: '/online-consultation', permanent: true },

// Regex pattern (careful!)
{ source: '/articles/:slug(a2-.*)', destination: '/articles', permanent: true },
```

---

## Commit History

Once complete, the commit log should show:
```
fix: resolve 6x 522 timeout errors (backend tuning)
fix: resolve 8x 400 bad request errors (validation fixes)
fix: add 20x 404 redirects from error monitoring
feat: add HTTP error monitoring + Sentry alerts
```

---

## Troubleshooting

### Redirect Not Working?
```bash
# Check next.config.mjs for syntax
pnpm build  # Will fail if config is invalid

# Verify redirect loaded
curl -I https://ayurconnect.com/old-url
# If still 404, check:
# 1. Exact path match (case-sensitive)
# 2. Regex pattern correctness
# 3. Build cache cleared
```

### Redirect Chain Detected?
```bash
# Follow the chain
curl -I https://ayurconnect.com/url-1
# → 301 to /url-2
curl -I https://ayurconnect.com/url-2
# → 301 to /url-3
curl -I https://ayurconnect.com/url-3
# → 200 OK

# Solution: Redirect url-1 directly to url-3
```

### Sentry Not Capturing Errors?
```bash
# Check SENTRY_DSN is set
echo $SENTRY_DSN

# Verify in logs
pm2 logs ayurconnect-web | grep -i sentry

# Test capture
curl https://ayurconnect.com/__sentry-test-error__ 2>&1 | head -20
```

---

## Questions?

Use this document to:
1. Provide the 34 error URLs
2. Track progress through the fix commits
3. Reference the monitoring setup
4. Debug any deployment issues

Next action: **Provide the list of 34 error URLs** → I'll complete the full fix.
