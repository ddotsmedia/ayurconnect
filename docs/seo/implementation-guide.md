# Meta Description Implementation Guide

**Repo**: `ayurconnect.com` (Next.js 15 App Router)
**Deadline**: 2 weeks from CSV hand-off
**Owner**: Web team

---

## What we're doing and why

The [meta-descriptions.csv](./meta-descriptions.csv) file lists **~60 priority pages** with hand-written meta descriptions, each **155-160 characters**, keyword-natural, and CTA-inclusive. Google truncates SERP snippets at roughly 155-160 characters on desktop and ~120 on mobile — writing in this range gives the highest chance the whole description shows without ellipsis on desktop while keeping the CTA in the visible prefix on mobile.

Google is not obliged to use your description — it may synthesise its own from the page body if it thinks the query fits the page better. That's expected. Providing a good one shifts the odds; it doesn't force the outcome.

---

## Where meta descriptions live in this repo

This is a Next.js 15 App Router app. Every route sets its metadata via one of two mechanisms:

**Static pages** — export a `metadata` const at the top of `page.tsx`:
```tsx
import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  path:        '/doctors',
  title:       'Find an Ayurveda Doctor',
  description: 'Browse verified Ayurveda doctors across Kerala, UAE, and GCC. Filter by specialisation, city, and language. Book a free first consultation directly.',
  keywords:    ['ayurveda doctor', 'verified BAMS', 'kerala ayurveda doctor'],
})
```

**Dynamic pages** (e.g. `/doctors/[id]`, `/conditions/[slug]`) — export an async `generateMetadata` function:
```tsx
export async function generateMetadata({ params }): Promise<Metadata> {
  const { slug } = await params
  const post = await fetchPost(slug)
  return pageMetadata({
    path:        `/conditions/${slug}`,
    title:       post.title,
    description: post.metaDescription,   // pre-computed in CMS/data file
    type:        'article',
  })
}
```

The `pageMetadata()` helper in [apps/web/src/lib/seo.ts](../../apps/web/src/lib/seo.ts) applies our sitewide conventions: title template `%s | AyurConnect`, canonical URL, OG + Twitter tags, `robots: { index: true, follow: true }` with max-preview directives. **Do not hand-roll the metadata object** — always go through `pageMetadata()` so canonical and OG stay consistent.

---

## Step-by-step: applying one row from the CSV

For each row in `meta-descriptions.csv`:

1. **Find the page file** — the URL path maps directly to `apps/web/src/app/{path}/page.tsx`. Examples:
   - `/` → `apps/web/src/app/page.tsx`
   - `/doctors` → `apps/web/src/app/doctors/page.tsx`
   - `/conditions/pcos-ayurveda` → `apps/web/src/app/conditions/pcos-ayurveda/page.tsx`
   - `/treatments/pcos` → dynamic route at `apps/web/src/app/treatments/[slug]/page.tsx` reading from `apps/web/src/app/treatments/_data/conditions.ts` — update the description in the `Condition` object, not the route file.

2. **Locate the current metadata** — search for `export const metadata` (static) or `generateMetadata` (dynamic) in that file. If the current description matches column 3 in the CSV, you're replacing exactly one string.

3. **Paste the new description into the `description:` field** of `pageMetadata({...})`. Do NOT include the title in the description — Next composes the `<meta name="description">` tag from `description:` alone.

4. **Update the CSV row** — change `Status` from `not implemented` → `implemented`.

5. **Commit in batches of ~10 pages** with a message like `chore(seo): meta descriptions batch 3 (conditions)`. Small commits make it easy to bisect if something regresses.

---

## Character count — how to check quickly

- **In-editor**: VS Code selects text and shows a character count in the bottom-right status bar. Aim for **155-160** including spaces.
- **Command line**: `echo -n "your description" | wc -c` (the `-n` prevents wc counting a trailing newline).
- **CSV column**: I've pre-filled the `Character Count` column for every row. Verify after any edit.
- **In-code invariant** (optional): if you want a build-time guard, add this check in `apps/web/src/lib/seo.ts` around the `clip()` call:
  ```ts
  if (process.env.NODE_ENV === 'development' && opts.description.length > 160) {
    console.warn(`[seo] description ${opts.description.length} chars, will be truncated: ${opts.path}`)
  }
  ```

---

## Mobile-first considerations

Google's mobile SERP shows **~120 characters** of description; the remaining ~40 get truncated with `…`. To stay effective on mobile:

- **Front-load the value proposition** — the primary keyword + benefit should be in the first ~110 characters.
- **CTA in the last third** — a shortened description on mobile still shows the front. If the CTA is in char 155, it disappears on mobile. Rewrite so the CTA fits inside the first 120 chars whenever possible.
- **Example**:
  - ❌ Bad (CTA at char 150): `Kerala's most trusted Ayurveda platform connecting patients and verified BAMS doctors across UAE and India for holistic wellness. Book today.`
  - ✅ Good (CTA at char 90): `Book verified Ayurveda doctors in Kerala + UAE. Free first consultation, WhatsApp support. Trusted by patients across India, GCC, and Europe daily.`

The 60 descriptions in `meta-descriptions.csv` follow this pattern. Keep it up for any new pages you add.

---

## Testing meta descriptions

**Local (before deploy)**
1. Run `pnpm --filter web dev`
2. Open the page in Chrome, right-click → View Page Source
3. Search for `<meta name="description"` — confirm the text matches the CSV
4. Also check `<meta property="og:description"` and `<meta name="twitter:description"` — `pageMetadata()` mirrors the description across all three

**Post-deploy (production)**
1. Curl the page: `curl -s https://ayurconnect.com/doctors | grep -iE 'meta name="description"|og:description'`
2. Confirm the response is your text, not the sitewide fallback from `apps/web/src/app/layout.tsx`

**SERP simulators** (visual preview of what Google will show)
- **Google's own Rich Results Test** — https://search.google.com/test/rich-results — enter the live URL, expand "Preview" to see mobile + desktop SERP renders
- **Mangools SERP Simulator** — https://mangools.com/free-seo-tools/serp-simulator/ — quick side-by-side desktop vs mobile with pixel widths
- **SISTRIX SERP Snippet Generator** — https://app.sistrix.com/en/serp-snippet-generator — accurate character count + pixel width

Use any one. All three give the same "will Google truncate my description?" answer within a few pixels.

---

## Common mistakes to avoid

| Mistake | Why it's bad | Fix |
|---|---|---|
| Keyword stuffing (repeating the keyword 3+ times) | Google may rewrite your description with its own extract | Use keyword ONCE, naturally, in the first half |
| Two descriptions with identical text | Duplicates hurt Google's confidence in the whole site | Every row in the CSV is unique; keep it that way for new pages |
| Description shorter than 100 chars | Google will pad with body content, so your CTA gets dropped | Aim 130-160; 155 is sweet spot |
| Description longer than 160 chars | Truncated on desktop, CTA lost on mobile | Trim to 155; use `wc -c` |
| Description = title | Wastes the description slot; Google may skip it | Description should add value beyond the title |
| Including brand at both ends | "AyurConnect: Find Ayurveda doctors on AyurConnect" — redundant | Brand goes in the title, not the description |
| Emojis or unusual Unicode | Some renderers show 🔲; character counts may lie | Plain ASCII + standard punctuation only |
| Hard-coded HTML entities (`&amp;`, `&#39;`) | Next.js will double-encode | Use the actual character (`&`, `'`) |
| Personal info / phone numbers in description | Reduces trust score; not indexable text | Keep contact info on the page body |
| Referencing "click here" / "this page" | Google penalises vague CTAs | Use action verbs: "Book", "Explore", "Read", "Compare" |

---

## Deadline & workflow

**Week 1**
- Days 1-2: apply the top 20 rows (homepage, /doctors, /hospitals, /online-consultation, /conditions library, all 5 condition detail pages, all 10 treatment detail pages)
- Days 3-4: apply the next 20 (/panchakarma, /herbs, /articles, /news, /health-tips, /tourism, /heal-in-kerala, /karkidaka, all city + hospital-directory pages)
- Day 5: PR review + merge

**Week 2**
- Days 6-8: remaining 20 (/prakriti-quiz, /doctor-match, /ayurbot, /cost-estimator, feature tools, audience pages, legal + about)
- Day 9: deploy to production
- Days 10-14: monitor Google Search Console (see [verification-checklist.md](./verification-checklist.md))

**Any page not in the CSV** — the sitewide fallback in `apps/web/src/app/layout.tsx` kicks in. That's acceptable for admin pages and rarely-visited utilities. For any new user-facing page, add a row to the CSV as part of the PR that introduces it.

---

## Where to add descriptions for new/future pages

The CSV is the source of truth for what a page's description SHOULD be. The code is the source of truth for what it IS. When they diverge, update both:

1. Add or update the row in `docs/seo/meta-descriptions.csv`
2. Update the `metadata` export in the page's `page.tsx`
3. Both changes in the same PR — the CSV row's `Status` column is your changelog

New pages that need SEO-optimised descriptions: at PR review time, block if the CSV row is missing.
