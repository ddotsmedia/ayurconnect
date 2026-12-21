import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
// @sentry/nextjs v11 moved withSentryConfig to '@sentry/nextjs/config'; v10 and older
// export it from the package root. Try the new path first and fall back so the
// build works with either major version.
const sentryBuild = await import('@sentry/nextjs/config').catch(() => import('@sentry/nextjs'))
const withSentryConfig = sentryBuild.withSentryConfig ?? sentryBuild.default?.withSentryConfig

const __dirname = dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: resolve(__dirname, '../..'),
  transpilePackages: ['@ayurconnect/ui'],
  // ── Image optimization ────────────────────────────────────────────────
  // Serve AVIF/WebP with size negotiation via /_next/image. remotePatterns
  // is an EXPLICIT allowlist — DO NOT use `hostname: '**'` here (SSRF-risk:
  // it turns your Next.js server into an open image proxy). Add hosts here
  // as new upload sources are wired up.
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86400, // 24h — user-avatar CDN cache
    remotePatterns: [
      { protocol: 'https', hostname: 'api.ayurconnect.com' },
      { protocol: 'https', hostname: 'ayurconnect.com' },
      { protocol: 'https', hostname: 'cdn.ayurconnect.com' },
      // Dev-only: API + MinIO served over http on localhost.
      { protocol: 'http',  hostname: 'localhost' },
      { protocol: 'http',  hostname: '127.0.0.1' },
    ],
  },
  // Next 15 streams HTML for dynamic pages, which pushes <title> and
  // <meta name="description"> tags into <body> rather than <head>. On live
  // ayurconnect.com the description was landing near byte 91,930 —
  // inside the body — which some crawlers do not read. htmlLimitedBots
  // tells Next: "for these user agents, block the response until the
  // metadata is ready and emit it in <head>". `/.*/` is a regex that
  // matches every user agent, so every request gets the correct behaviour.
  // Perf cost: a small TTFB increase on the affected pages (metadata
  // resolution can no longer overlap with data fetch). SEO gain: title +
  // description reliably land in <head> where every bot expects them.
  experimental: {
  },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: 'http://localhost:4100/:path*' },
      // Single-segment rewrite for the legacy SEO pattern. Multi-segment
      // /jobs/:slug-jobs/:location would over-match /jobs/ayurveda-jobs/[country],
      // so we only rewrite the single-segment form here and ship canonical
      // /jobs/specialization/[slug]/[location] URLs everywhere else.
      { source: '/jobs/:slug-jobs', destination: '/jobs/specialization/:slug' },
    ]
  },
  async redirects() {
    return [
      // ── Canonical host: 301 www → apex ──
      // SEO duplicate-content fix. www.ayurconnect.com and ayurconnect.com
      // were both serving 200 (nginx forwards both to Next.js without a
      // redirect; Cloudflare isn't redirecting either). With this rule,
      // every www request 301s to the apex.
      //
      // The nginx layer is also updated in /nginx.conf for future deploys,
      // but the Next.js redirect ensures the canonical-host policy ships
      // automatically via the standard pnpm deploy pipeline regardless of
      // whether nginx.conf has been manually copied to the VPS.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.ayurconnect.com' }],
        destination: 'https://ayurconnect.com/:path*',
        permanent: true,
      },
      // SEO referenced /blog throughout the strategy doc; we shipped /articles
      // earlier as the public knowledge route. Permanent redirect so any
      // backlink to /blog or /blog/<slug> lands on the live page.
      { source: '/blog',          destination: '/articles',       permanent: true },
      { source: '/blog/:slug',    destination: '/articles/:slug', permanent: true },
      // Backlink/alias slugs that 404'd in production.
      { source: '/conditions/pcos-pcod', destination: '/conditions/pcos',          permanent: true },
      { source: '/jobs/licensing/dha',   destination: '/jobs/licensing/dha-dubai', permanent: true },
      // 2026-07-07 — malformed URLs Google Search Console has crawled where
      // the anchor text got concatenated onto the href. No source in the
      // current codebase; likely from an old backlink or a 3rd-party scraper.
      // Defensive 301 to the correct destinations.
      { source: '/eventsEvents',             destination: '/events',      permanent: true },
      { source: '/leaderboardLeaderboard',   destination: '/leaderboard', permanent: true },
      // REMOVED 2026-09-02 — the assumption that '/articles/art-*' was
      // purely legacy junk was wrong. Real articles in the current DB
      // ALSO use 'art-*' ids (art-brahmi-cognition-research etc.), so
      // this redirect was blackholing every real article link on
      // /articles and 301ing it back to the listing — the entire
      // Knowledge library was a dead end for users and Google.
      // Legacy 'art-*' ids that don't back a real article now surface
      // as 404 per /articles/[id]/page.tsx:257's strict notFound()
      // policy, which is the owner's stated preference.
      // { source: '/articles/:slug(art-.*)', destination: '/articles', permanent: true },
      // 2026-07-07 pt.2 — additional legacy-URL cleanup found in GSC.
      // Old /book/* CMS: none of the current app uses this prefix; funnel
      // to the closest current surface (/learn/ebooks).
      { source: '/book',                     destination: '/learn/ebooks', permanent: true },
      { source: '/book/:path*',              destination: '/learn/ebooks', permanent: true },
      // Old /news/* CMS: current news lives under /articles + /articles/[id].
      { source: '/news',                     destination: '/articles',    permanent: true },
      { source: '/news/:path*',              destination: '/articles',    permanent: true },
      // REMOVED 2026-07-25 — the assumption that only cmq/cmr prefixes were
      // live was wrong. Prod DB has 14 doctors with 'cmp*' CUIDs (all live
      // signups), and this rule was blackholing every direct link to their
      // profile — WhatsApp share links, Google results, everything landing on
      // /doctors instead. If truly-legacy 'cmp*' IDs re-appear from an older
      // DB import, prefer scoping the pattern to that specific ID list rather
      // than a broad prefix regex.
      // { source: '/doctors/:id(cmp.*)',    destination: '/doctors',     permanent: true },
      // 2026-07-08 — Screaming Frog audit 404s. Treatment slugs never had
      // dedicated pages; funnel to /panchakarma (the closest current surface).
      // 2026-07-25 — external site linked /treatments/swarnamritha-prashana
      // (non-standard spelling of suvarnaprashana). No dedicated treatment
      // page exists in _data/conditions.ts; closest existing content is the
      // Lehana Vidhi infant-feeding note which covers suvarnaprashana in
      // depth. 301 there so search visitors land on real content.
      { source: '/treatments/swarnamritha-prashana', destination: '/learn/notes/lehana-vidhi-infant-feeding', permanent: true },
      { source: '/treatments/pizhichil',     destination: '/panchakarma', permanent: true },
      { source: '/treatments/panchakarma',   destination: '/panchakarma', permanent: true },
      { source: '/treatments/sirodhara',     destination: '/panchakarma', permanent: true },
      { source: '/treatments/njavarakizhi',  destination: '/panchakarma', permanent: true },
      { source: '/treatments/rasayana',      destination: '/panchakarma', permanent: true },
      { source: '/consult',                  destination: '/online-consultation', permanent: true },
      // 2026-07-18 — /medicine/* slugs that appeared in outbound audits but
      // never existed in _data.ts. Dasamoolarishta is a fermented preparation
      // of the same dashamoola roots as our Dasamoolakashayam entry; the
      // pizhichil oil is dhanwantharam. 301 to the closest existing entries.
      { source: '/medicine/dasamoolarishtam', destination: '/medicine/dasamoolakashayam',   permanent: true },
      { source: '/medicine/pizhichil-tailam', destination: '/medicine/dhanwantharam-tailam', permanent: true },
      // Phase 6 (2026-07-23) — canonical login route is /sign-in (Better Auth).
      // Redirect common aliases so users typing /login or /signin land on the
      // real page instead of a 404.
      { source: '/login',      destination: '/sign-in', permanent: true },
      { source: '/signin',     destination: '/sign-in', permanent: true },
      { source: '/auth/login', destination: '/sign-in', permanent: true },
      // 2026-08-07 — GSC 404 recovery, batch 1. Pages that existed at some
      // point (verified via `git log --diff-filter=D`) and were removed
      // without redirects. All targets verified present on disk / in _data
      // slugs before shipping. If Google had these indexed, the 301 tells it
      // to move the ranking signal to the current canonical page.
      // ── /conditions/* — old '-ayurveda' suffixed variants ──
      { source: '/conditions/diabetes-ayurveda', destination: '/conditions/diabetes',      permanent: true },
      { source: '/conditions/pcos-ayurveda',     destination: '/conditions/pcos',          permanent: true },
      { source: '/conditions/thyroid-ayurveda',  destination: '/conditions/thyroid',       permanent: true },
      { source: '/conditions/skin-disorders',    destination: '/conditions/skin-diseases', permanent: true },
      { source: '/conditions/joint-pain',        destination: '/conditions/arthritis',     permanent: true },
      // ── /services/* — removed section, funnel to closest current surface ──
      { source: '/services/panchakarma',           destination: '/panchakarma',         permanent: true },
      { source: '/services/ayurvedic-massage',     destination: '/panchakarma',         permanent: true },
      { source: '/services/online-consultation',   destination: '/online-consultation', permanent: true },
      { source: '/services/wellness-consultation', destination: '/wellness-plans',      permanent: true },
      { source: '/services/herbal-medicine',       destination: '/formulary',           permanent: true },
      // ── /fees — deleted after cost-estimator ship ──
      { source: '/fees', destination: '/cost-estimator', permanent: true },

      // 2026-08-11 — GSC 404 recovery, batch 2 (158 URL list).
      //
      // ═══ Malformed URLs (17) — doubled title pattern ═══════════════════
      // Same shape as /eventsEvents and /leaderboardLeaderboard from the
      // 2026-07-07 batch — anchor-text got concatenated onto the href by
      // some third-party scraper / broken CMS export. Each redirects to the
      // real page. All targets verified present on disk.
      { source: '/aboutAbout',             destination: '/about',        permanent: true },
      { source: '/amaiAMAI',               destination: '/amai',         permanent: true },
      { source: '/articlesArticles',       destination: '/articles',     permanent: true },
      { source: '/conditionsConditions',   destination: '/conditions',   permanent: true },
      { source: '/contactContact',         destination: '/contact',      permanent: true },
      { source: '/forumForum',             destination: '/forum',        permanent: true },
      { source: '/formularyFormulary',     destination: '/formulary',    permanent: true },
      { source: '/heritageHeritage',       destination: '/heritage',     permanent: true },
      { source: '/herbsHerbs',             destination: '/herbs',        permanent: true },
      { source: '/jobsJobs',               destination: '/jobs',         permanent: true },
      { source: '/karkidakaKarkidaka',     destination: '/karkidaka',    permanent: true },
      { source: '/newsNews',               destination: '/articles',     permanent: true }, // /news itself already 301s → /articles
      { source: '/partnershipPartnership', destination: '/partnership',  permanent: true },
      { source: '/privacyPrivacy',         destination: '/privacy',      permanent: true },
      { source: '/registerRegister',       destination: '/register',     permanent: true },
      { source: '/seminarsSeminars',       destination: '/seminars',     permanent: true },
      { source: '/treatmentsTreatments',   destination: '/treatments',   permanent: true },

      // ═══ /treatments/* — Panchakarma procedures (24) ═══════════════════
      // /treatments/[slug] backs 10 CONDITION-based slugs (pcos, arthritis,
      // stress-anxiety, diabetes, etc. per _data/conditions.ts). The URLs
      // below are Panchakarma PROCEDURES (abhyanga, basti, dhara, nasya…),
      // not conditions — Google indexed them from external sites that
      // treated /treatments/* as a procedure catalog. Funnel to
      // /panchakarma (the canonical procedure surface), same pattern as
      // the 2026-07-25 pizhichil/sirodhara/njavarakizhi batch above.
      { source: '/treatments/abhyanga',            destination: '/panchakarma', permanent: true },
      { source: '/treatments/akshi-tarpana',       destination: '/panchakarma', permanent: true },
      { source: '/treatments/basti',               destination: '/panchakarma', permanent: true },
      { source: '/treatments/churna-pinda-sveda',  destination: '/panchakarma', permanent: true },
      { source: '/treatments/dhara',               destination: '/panchakarma', permanent: true },
      { source: '/treatments/dried-flower-therapy', destination: '/panchakarma', permanent: true },
      { source: '/treatments/dry-massage',         destination: '/panchakarma', permanent: true },
      { source: '/treatments/swedana',             destination: '/panchakarma', permanent: true },
      { source: '/treatments/herbal-steam',        destination: '/panchakarma', permanent: true },
      { source: '/treatments/kavala-gandoosha',    destination: '/panchakarma', permanent: true },
      { source: '/treatments/kizhi',               destination: '/panchakarma', permanent: true },
      { source: '/treatments/mardana',             destination: '/panchakarma', permanent: true },
      { source: '/treatments/marma-therapy',       destination: '/panchakarma', permanent: true },
      { source: '/treatments/nasya',               destination: '/panchakarma', permanent: true },
      { source: '/treatments/oil-massage',         destination: '/panchakarma', permanent: true },
      { source: '/treatments/pichu',               destination: '/panchakarma', permanent: true },
      { source: '/treatments/pizichil',            destination: '/panchakarma', permanent: true }, // note: pizichil vs pizhichil (existing)
      { source: '/treatments/pratimarsha-nasya',   destination: '/panchakarma', permanent: true },
      { source: '/treatments/shiro-abhyanga',      destination: '/panchakarma', permanent: true },
      { source: '/treatments/shiro-vasti',         destination: '/panchakarma', permanent: true },
      { source: '/treatments/udwarthanam',         destination: '/panchakarma', permanent: true },
      { source: '/treatments/vasti-therapy',       destination: '/panchakarma', permanent: true },
      { source: '/treatments/virechanam',          destination: '/panchakarma', permanent: true },
      { source: '/treatments/yantra-therapy',      destination: '/panchakarma', permanent: true },

      // ═══ Legacy slug-prefix catchalls (regex) ══════════════════════════
      // Old CMS-era ID prefixes for content types that later moved to
      // human-readable slugs (or to CUIDs). Regex-narrow to just the
      // known legacy prefixes so live rows with different id shapes are
      // NOT accidentally caught (that's what removed the /doctors cmp.*
      // rule in 2026-07-25 — it was blackholing live signups).
      // Note: path-to-regexp forbids capture groups inside the constraint
      // (( … ) at position N). Split each alternation into its own rule.
      { source: '/articles/:slug(a2-.*)',           destination: '/articles',    permanent: true },
      { source: '/articles/:slug(a3-.*)',           destination: '/articles',    permanent: true },
      { source: '/articles/:slug(td-.*)',           destination: '/articles',    permanent: true },
      { source: '/health-tips/:slug(tip-.*)',       destination: '/health-tips', permanent: true },
      { source: '/hospitals/:slug(hosp-.*)',        destination: '/hospitals',   permanent: true },
      { source: '/hospitals/:slug(hospital-.*)',    destination: '/hospitals',   permanent: true },

      // ═══ Aspirational article slugs (9) ═════════════════════════════════
      // Google indexed these from external sites (or the sitemap in an
      // earlier state) but the articles were never actually published.
      // Funnel to /articles rather than leaving them 404. If any of these
      // topics get published later with the same slug, delete the rule.
      { source: '/articles/seasonal-wellness',  destination: '/articles', permanent: true },
      { source: '/articles/digestive-health',   destination: '/articles', permanent: true },
      { source: '/articles/mental-clarity',     destination: '/articles', permanent: true },
      { source: '/articles/sleep-wellness',     destination: '/articles', permanent: true },
      { source: '/articles/stress-management',  destination: '/articles', permanent: true },
      { source: '/articles/immunity-boost',     destination: '/articles', permanent: true },
      { source: '/articles/joint-health',       destination: '/articles', permanent: true },
      { source: '/articles/skin-wellness',      destination: '/articles', permanent: true },
      { source: '/articles/women-health',       destination: '/articles', permanent: true },

      // ═══ Aspirational health-tip slugs (3) ══════════════════════════════
      { source: '/health-tips/seasonal-care', destination: '/health-tips', permanent: true },
      { source: '/health-tips/daily-routine', destination: '/health-tips', permanent: true },
      { source: '/health-tips/diet-tips',     destination: '/health-tips', permanent: true },

      // ═══ /learn/* — non-existent pages ══════════════════════════════════
      { source: '/learn/ayurveda-101',    destination: '/learn', permanent: true },
      { source: '/learn/doshas-explained', destination: '/learn', permanent: true },

      // ═══ Seed-event slugs removed 2026-10-11 (3 still indexed by Google) ═══
      // events-seed.ts was cleared in commit 2d0eecd. The 10 fake-event slug
      // pages now 404; Google had 3 indexed. Permanent 301 → /events so
      // users land on the real listing page and Google updates its index.
      { source: '/events/kerala-ayurveda-international-conference-2026', destination: '/events', permanent: true },
      { source: '/events/kerala-ayurveda-diaspora-conference-dubai',     destination: '/events', permanent: true },
      { source: '/events/cme-pizhichil-protocol-update-workshop',        destination: '/events', permanent: true },
      { source: '/events/cme-managing-thyroid-ayurveda-diaspora',        destination: '/events', permanent: true },
      { source: '/events/karkidaka-residential-panchakarma-7day',        destination: '/events', permanent: true },
      { source: '/events/karkidaka-residential-panchakarma-14day',       destination: '/events', permanent: true },
      { source: '/events/webinar-herb-drug-interactions-online',         destination: '/events', permanent: true },
      { source: '/events/webinar-ritucharya-for-uae-residents',          destination: '/events', permanent: true },
      { source: '/events/kerala-ayurveda-expo-trivandrum',               destination: '/events', permanent: true },
      { source: '/events/uae-community-health-camp-sharjah',             destination: '/events', permanent: true },
    ]
  },
  async headers() {
    // Security headers from Next.js — nginx also sets the static ones; this
    // covers any path served directly by Next (e.g. if nginx is bypassed in
    // a dev/staging env) and adds the dynamic CSP that nginx can't easily
    // express. Keep these in sync with nginx.conf.
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
          { key: 'X-Content-Type-Options',    value: 'nosniff' },
          { key: 'X-Frame-Options',           value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
          { key: 'X-DNS-Prefetch-Control',    value: 'on' },
          // Phase 16 (2026-07-23) — modern browsers ignore X-XSS-Protection
          // and its legacy filter had known bypasses. Explicitly set 0 per
          // OWASP recommendation; CSP is the real protection.
          { key: 'X-XSS-Protection',          value: '0' },
          // Phase 16 — cross-origin isolation. same-origin/same-site keeps
          // our windows/resources from being poked at by 3rd-party origins
          // without breaking embedded razorpay / daily.co iframes (which
          // load INTO our pages, not the other way around).
          { key: 'Cross-Origin-Opener-Policy',   value: 'same-origin' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
          {
            key: 'Permissions-Policy',
            value:
              'geolocation=(), microphone=(self), camera=(self), payment=(self), fullscreen=(self), ' +
              'accelerometer=(), gyroscope=(), magnetometer=(), interest-cohort=()',
          },
          {
            // Content Security Policy — locked-down baseline. Inline scripts
            // and styles are allowed because Next.js' streaming SSR and
            // JSON-LD <script> blocks need them. unsafe-eval is required by
            // some Next.js client bundles in development; production builds
            // can usually remove it but Next 15 RSC still emits some.
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://*.daily.co https://www.googletagmanager.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https: wss:",
              "frame-src https://*.daily.co https://checkout.razorpay.com https://api.razorpay.com",
              "media-src 'self' blob: https:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self' https://checkout.razorpay.com",
              "frame-ancestors 'self'",
              'upgrade-insecure-requests',
            ].join('; '),
          },
        ],
      },
    ]
  },
}

// ── Sentry wrap ──────────────────────────────────────────────────────
// withSentryConfig auto-instruments the build (source map upload, tunnel
// route, tree-shakeable init). Every option below is conditional so a
// build with NO Sentry env vars set (dev, CI, first-time deploy) still
// works cleanly — the SDK just no-ops at runtime and the source-map
// upload step is skipped.
//
// silent: true suppresses the "no auth token" build warning that would
// otherwise fire on every dev build. When you set SENTRY_AUTH_TOKEN,
// upload starts silently succeeding — check Sentry Releases to confirm.
export default withSentryConfig(nextConfig, {
  org:                     process.env.SENTRY_ORG,
  project:                 process.env.SENTRY_PROJECT,
  authToken:               process.env.SENTRY_AUTH_TOKEN,
  silent:                  true,
  hideSourceMaps:          true,   // don't ship .map files to public URLs
  disableLogger:           true,   // tree-shake Sentry's own logger from prod bundle
  // Skip source-map upload if the auth token isn't configured — building
  // still succeeds; you just don't get symbolication in Sentry until the
  // token is set. Setting to true unconditionally would fail every build
  // that runs without CI secrets.
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
  // If you enable Sentry's tunnel to bypass ad-blockers, uncomment and
  // ensure the /monitoring route isn't in your CSP or robots.txt.
  // tunnelRoute: '/monitoring',
})
