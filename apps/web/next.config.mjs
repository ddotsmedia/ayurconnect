import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
export default {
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
      // Old `art-*` article slugs from a previous CMS schema. The current
      // /articles/[id] page also self-heals unknown ids by redirecting to
      // /articles — this pattern short-circuits the DB round-trip.
      { source: '/articles/:slug(art-.*)',   destination: '/articles',    permanent: true },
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
