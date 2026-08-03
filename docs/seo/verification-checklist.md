# Meta Description Verification Checklist

Use this **AFTER** deploying the meta descriptions from [meta-descriptions.csv](./meta-descriptions.csv) to production.

Google's crawler is not instantaneous. Realistic timelines:
- **Immediate** (within minutes): source of the live HTML shows your new description
- **24-48 hours**: Google re-crawls high-traffic pages (homepage, main directories)
- **7-14 days**: Google re-crawls mid-traffic pages
- **30+ days**: Google re-crawls long-tail pages

If a description isn't reflected in SERPs after **14 days** for a priority page, follow the recovery steps at the bottom.

---

## Step 1 — verify the HTML has the new description

**Before touching Google, confirm production HTML is correct.** If the HTML is wrong, Google can't know about it.

```bash
# Replace /doctors with any path from the CSV
curl -s https://ayurconnect.com/doctors | grep -iE '<meta name="description"|<meta property="og:description"'
```

**Expected**: your text from the CSV `New Optimized Meta Description` column, exactly.

Check for **every priority page** in the CSV. Batch it:
```bash
# Save as scripts/check-meta.sh (or just run inline)
while IFS=',' read -r url _ _ new_desc _; do
  [ "$url" = "Page URL" ] && continue
  actual=$(curl -s "https://ayurconnect.com${url}" | grep -oiE '<meta name="description"[^>]*content="[^"]*"' | head -1)
  echo "${url} → ${actual}"
done < docs/seo/meta-descriptions.csv
```

Update the CSV `Status` column from `implemented` → `verified` for every page whose live HTML matches.

---

## Step 2 — submit a re-crawl request via Google Search Console

For **priority pages** (top 10 in the CSV), don't wait for the next natural crawl.

1. Sign in to **Google Search Console** — https://search.google.com/search-console
2. Select the `ayurconnect.com` property
3. Use the **URL Inspection** tool at the top (paste the full URL, e.g. `https://ayurconnect.com/doctors`)
4. Click **Request Indexing** — this queues an out-of-band crawl, usually processed within 24-48 hours
5. Rate-limit awareness: GSC caps this at ~10-12 URLs per property per day. Use it on the highest-value pages first (homepage, /doctors, /online-consultation, /hospitals, /conditions).

For the rest, wait for the natural crawl. Rely on your **sitemap.xml** (at `https://ayurconnect.com/sitemap.xml`) to speed re-discovery — after the deploy, verify it lists all pages and re-submit in GSC:
- Search Console → Sitemaps → paste `sitemap.xml` → Submit

---

## Step 3 — check what Google is actually showing in SERPs

**24-48 hours after re-crawl**, verify Google is USING your description (not synthesising its own from the body).

### Method A — site: search
Google search: `site:ayurconnect.com/doctors`

Look at the SERP snippet. Three possible outcomes:
- ✅ **Exact match** — Google is using your description
- ⚠️ **Similar but shortened** — Google is using your description but truncated (usually a length issue; see recovery)
- ❌ **Different text entirely** — Google is synthesising from body content (see recovery)

Repeat for every priority page. Update the CSV row's `Status`:
- exact/truncated match → `verified`
- different text → leave `implemented` and add a note

### Method B — GSC Performance report
1. GSC → Performance → Search Results
2. Filter by URL: paste the page URL
3. Compare the CTR trend for the 7 days before + 14 days after deploy — a good description should modestly lift CTR (often 5-15% on evergreen pages)

### Method C — desktop + mobile SERP simulators
- **Mangools SERP Simulator** — https://mangools.com/free-seo-tools/serp-simulator/
- **SISTRIX SERP Snippet Generator** — https://app.sistrix.com/en/serp-snippet-generator
- **Google's Rich Results Test** — https://search.google.com/test/rich-results (accepts live URL)

Paste your title + description → confirm no truncation on desktop, front-loaded value on mobile.

---

## Step 4 — what to do if Google isn't using your description

Google rewrites descriptions when it thinks the query intent is not well-served by your text. This is not a bug; it's Google being helpful. But you can improve the odds:

### If Google shows your description on some queries and rewrites on others
- **Normal behaviour.** For queries the description matches, Google uses yours. For long-tail queries where it needs to highlight a specific answer from the body, it synthesises. Don't over-optimise.

### If Google shows a different description consistently
Diagnose in this order:

1. **Query mismatch** — Google is picking a description that better matches the top-ranking query. Adjust your description to include that query's language.
   - Example: your description is about "Ayurveda doctors in Kerala"; Google rewrites to highlight "book online consultation" because that's a stronger query. Add "online consultation" to your description.

2. **Length issue** — description is >160 chars (truncated) or <100 (Google pads). Trim/expand.

3. **Duplicate content** — check that two pages don't have identical descriptions. GSC → Coverage → look for warnings.

4. **Description doesn't match visible page content** — Google penalises descriptions that promise things the page doesn't deliver. Audit: does the CTA in the description actually exist on the page?

5. **Page has low authority for the query** — no description tweak will fix this. Improve the page content, get backlinks, wait.

6. **Description uses tags/quotes Google strips** — no HTML in descriptions. Plain text with standard punctuation only.

Once you've fixed one of these, resubmit via URL Inspection (Step 2) and re-check in 48 hours.

### If Google shows NO description at all (or only your brand name)
Very unusual. Usually means Google can't crawl the page (`robots.txt` block, `noindex` on the URL). Check:
- `curl -sI https://ayurconnect.com/doctors | grep -i x-robots-tag`
- View source → check for `<meta name="robots" content="noindex">`
- GSC → URL Inspection → look for the "Not indexed" reason

Fix the crawl block, re-request indexing.

---

## Tools reference

| Tool | Use | Cost |
|---|---|---|
| **Google Search Console** | Truth source for how Google sees your site. URL Inspection, coverage, performance | Free |
| **Google Rich Results Test** | Live URL preview of SERP snippet (desktop + mobile) | Free |
| **Mangools SERP Simulator** | Quick copy-paste preview | Free |
| **SISTRIX Snippet Generator** | Pixel-accurate character + width check | Free |
| **Chrome DevTools → Network → view source** | Confirm HTML is what you deployed | Free (built-in) |
| **`curl -s URL \| grep meta`** | CLI verification, scriptable for batch | Free (built-in) |
| **Google Search itself** (`site:ayurconnect.com/path`) | See the actual SERP snippet Google is showing | Free |

Do NOT need: paid SEO tools (Semrush, Ahrefs) for this task. GSC + curl + a SERP simulator cover it.

---

## Ongoing hygiene

- **New pages** — enforce in PR review that any new user-facing route ships with a CSV row + verified 155-160 char description.
- **Quarterly audit** — every ~90 days, spot-check 5 random priority pages via `site:` search. If Google has drifted off your descriptions across most of them, refresh the copy (Google's language model preferences change).
- **After a redesign** — if the page body content changes materially, revisit the description. Google may prefer to synthesise if the body now covers something the old description doesn't reflect.
- **CSV is the changelog** — the `Status` column reflects reality. Keep it current.
