import type { FastifyPluginAsync } from 'fastify'
import { load as cheerioLoad } from 'cheerio'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { chat } from '../lib/llm.js'

export const autoPrefix = '/admin/clinic-from-url'

// Admin-only, READ-ONLY helper: paste a clinic's website / social / maps links
// and get back a draft of the Hospital fields plus a preview. It never writes
// to the database; the admin reviews the draft and saves it through the normal
// hospital form, which keeps it in the 'pending' moderation state.
//
// Safety: server-side fetching of admin-supplied URLs is an SSRF risk, so every
// request (and every redirect hop) is checked to be http(s) on a public IP,
// with a timeout and a response size cap.

const MAX_URLS = 5
const MAX_BYTES = 1_500_000
const TIMEOUT_MS = 8_000
const MAX_REDIRECTS = 3
const UA = 'AyurConnectBot/1.0 (+https://ayurconnect.com) admin-assisted listing import'

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase()
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:') && isPrivateIp(v.slice(7))
  }
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n))) return true
  const [a, b] = p as [number, number, number, number]
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224
}

async function assertPublicUrl(raw: string): Promise<URL> {
  const u = new URL(raw)
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('only http(s) links are allowed')
  if (u.username || u.password) throw new Error('links with credentials are not allowed')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) throw new Error('private address')
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error('private address')
  return u
}

async function safeFetchHtml(raw: string): Promise<{ url: string; html: string }> {
  let current = raw
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const u = await assertPublicUrl(current)
    const res = await fetch(u, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' },
    })
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      if (!loc) throw new Error('redirect without location')
      current = new URL(loc, u).toString()
      continue
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const type = res.headers.get('content-type') ?? ''
    if (!/text\/html|application\/xhtml/i.test(type)) throw new Error('not an HTML page')
    const reader = res.body?.getReader()
    if (!reader) throw new Error('empty response')
    const chunks: Uint8Array[] = []
    let total = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > MAX_BYTES) { await reader.cancel(); break }
      chunks.push(value)
    }
    return { url: u.toString(), html: Buffer.concat(chunks).toString('utf8') }
  }
  throw new Error('too many redirects')
}

type Extracted = {
  url: string
  title: string | null
  description: string | null
  image: string | null
  siteName: string | null
  phones: string[]
  emails: string[]
  whatsapp: string | null
  social: { instagramUrl?: string; facebookUrl?: string; youtubeUrl?: string; twitterUrl?: string; linkedinUrl?: string }
  jsonLd: unknown[]
  text: string
}

function abs(base: string, href: string | undefined): string | null {
  if (!href) return null
  try { return new URL(href, base).toString() } catch { return null }
}

function extract(url: string, html: string): Extracted {
  const $ = cheerioLoad(html)
  const meta = (n: string) => $(`meta[property="${n}"], meta[name="${n}"]`).attr('content')?.trim() || null
  const jsonLd: unknown[] = []
  $('script[type="application/ld+json"]').each((_, el) => {
    try { jsonLd.push(JSON.parse($(el).text())) } catch { /* ignore malformed block */ }
  })
  const phones = new Set<string>()
  const emails = new Set<string>()
  let whatsapp: string | null = null
  const social: Extracted['social'] = {}
  $('a[href]').each((_, el) => {
    const href = ($(el).attr('href') ?? '').trim()
    if (/^tel:/i.test(href)) phones.add(href.replace(/^tel:/i, '').replace(/[^\d+]/g, ''))
    else if (/^mailto:/i.test(href)) emails.add(href.replace(/^mailto:/i, '').split('?')[0]!.toLowerCase())
    else if (/wa\.me\/|api\.whatsapp\.com\/send|wa\.link\//i.test(href)) whatsapp ??= href
    else if (/instagram\.com\//i.test(href)) social.instagramUrl ??= href
    else if (/facebook\.com\//i.test(href)) social.facebookUrl ??= href
    else if (/youtube\.com\/|youtu\.be\//i.test(href)) social.youtubeUrl ??= href
    else if (/(twitter|x)\.com\//i.test(href)) social.twitterUrl ??= href
    else if (/linkedin\.com\//i.test(href)) social.linkedinUrl ??= href
  })
  $('script, style, noscript, svg, iframe').remove()
  const text = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 6000)
  return {
    url,
    title: meta('og:title') ?? ($('title').first().text().trim() || null),
    description: meta('og:description') ?? meta('description'),
    image: abs(url, meta('og:image') ?? undefined),
    siteName: meta('og:site_name'),
    phones: [...phones].slice(0, 5),
    emails: [...emails].slice(0, 5),
    whatsapp,
    social,
    jsonLd: jsonLd.slice(0, 5),
    text,
  }
}

const EMIRATES = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']

const SYSTEM = `You prepare a draft directory listing for an Ayurveda clinic from scraped web page data.
Return ONLY one JSON object, no markdown. Use null (or an empty array) for anything not clearly stated in the data. Never guess or invent facts.
Keys:
name (string|null), type ("clinic"|"hospital"|"panchakarma"|"wellness"|"pharmacy"|null),
country (ISO-2 like "AE"|null), state (emirate or state name|null; for UAE use one of: ${EMIRATES.join(', ')}), district (area/city|null),
address (string|null), contact (main phone with country code|null), whatsapp (digits with country code|null), email (string|null),
services (string[] of treatments/services stated), languages (string[]), panchakarma (boolean), establishedYear (number|null),
profile (2-3 sentence ORIGINAL summary written in your own words, neutral tone, no marketing claims you cannot verify),
confidence (object mapping each key above to "high"|"medium"|"low").`

function parseJson(text: string): Record<string, unknown> | null {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return null
  try { return JSON.parse(m[0]) as Record<string, unknown> } catch { return null }
}

const adminClinicFromUrl: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.requireAdmin)

  // POST /admin/clinic-from-url/preview
  // Body: { urls: string[] }  (website, Instagram, Facebook, Google Maps ...)
  // Returns: { draft, previews, errors } — nothing is saved.
  fastify.post('/preview', async (request, reply) => {
    const body = request.body as { urls?: unknown }
    const urls = Array.isArray(body?.urls)
      ? [...new Set((body.urls as unknown[]).filter((u): u is string => typeof u === 'string').map((u) => u.trim()).filter(Boolean))].slice(0, MAX_URLS)
      : []
    if (urls.length === 0) return reply.code(400).send({ error: 'urls required (1-5 links)' })

    const previews: Extracted[] = []
    const errors: Array<{ url: string; reason: string }> = []
    for (const raw of urls) {
      try {
        const { url, html } = await safeFetchHtml(raw)
        previews.push(extract(url, html))
      } catch (e) {
        errors.push({ url: raw, reason: e instanceof Error ? e.message : 'fetch failed' })
      }
    }
    if (previews.length === 0) return reply.code(422).send({ error: 'could not read any of the links', errors })

    const material = previews
      .map((p, i) => `--- Source ${i + 1}: ${p.url}\nTitle: ${p.title}\nDescription: ${p.description}\nPhones: ${p.phones.join(', ')}\nEmails: ${p.emails.join(', ')}\nWhatsApp: ${p.whatsapp}\nStructured data: ${JSON.stringify(p.jsonLd).slice(0, 2500)}\nPage text: ${p.text}`)
      .join('\n\n')
      .slice(0, 14_000)

    const result = await chat({ system: SYSTEM, message: material, maxTokens: 900 })
    let draft: Record<string, unknown> | null = null
    let aiNote: string | null = null
    if (result.ok) draft = parseJson(result.text)
    else aiNote = (result as { reason: string }).reason
    if (!draft && result.ok) aiNote = 'AI response could not be parsed; fill the fields manually'

    // Merge deterministic facts (these beat AI guesses): links, phones, emails, image.
    const social = Object.assign({}, ...previews.map((p) => p.social)) as Extracted['social']
    const first = previews[0]!
    const merged = {
      ...(draft ?? {}),
      name: (draft?.name as string | null) ?? first.siteName ?? first.title,
      contact: (draft?.contact as string | null) ?? previews.flatMap((p) => p.phones)[0] ?? null,
      email: (draft?.email as string | null) ?? previews.flatMap((p) => p.emails)[0] ?? null,
      websiteUrl: first.url,
      ...social,
      source: 'admin-from-url',
      sourceUrl: first.url,
    }
    return {
      draft: merged,
      previews: previews.map((p) => ({ url: p.url, title: p.title, description: p.description, image: p.image })),
      errors,
      aiNote,
      imageNote: 'Preview images are linked, not stored. Only use them on a listing with the clinic owner permission.',
    }
  })
}

export default adminClinicFromUrl
