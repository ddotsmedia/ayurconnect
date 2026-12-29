import Link from 'next/link'
import { GradientHero } from '@ayurconnect/ui'
import { BookOpen, ScrollText, FlaskConical, Leaf, Calendar, Search, MessageCircle, Star, Soup } from 'lucide-react'
import { API_INTERNAL as API } from '../../lib/server-fetch'
import { AYURVEDA_KEYWORDS } from '../../lib/seo'
import { Breadcrumbs } from '../../components/Breadcrumbs'
import { SavedArticles } from './_reader-tools'
import { SubmitArticle } from './_submit-form'

type Article = {
  id: string
  title: string
  content: string
  category: string
  source: string | null
  language: string
  createdAt: string
  featuredImage?: string | null
  featuredImageAlt?: string | null
  isFeatured?: boolean
  viewCount?: number
}

type Category = { id: string; name: string; description: string }

const CATEGORY_TONE: Record<string, { bg: string; chip: string; icon: typeof BookOpen }> = {
  'classical-text':   { bg: 'bg-amber-50',   chip: 'bg-amber-600 text-white',   icon: ScrollText },
  research:           { bg: 'bg-blue-50',    chip: 'bg-blue-600 text-white',    icon: FlaskConical },
  'seasonal-health':  { bg: 'bg-emerald-50', chip: 'bg-emerald-600 text-white', icon: Calendar },
  lifestyle:          { bg: 'bg-kerala-50',  chip: 'bg-kerala-700 text-white',  icon: Leaf },
  recipes:            { bg: 'bg-orange-50',  chip: 'bg-orange-600 text-white',  icon: Soup },
}

type SP = { category?: string; language?: string; search?: string; sort?: string; topic?: string; page?: string; write?: string; series?: string; by?: string }

type Doctor = { id: string; name: string; qualification: string | null; district: string | null; photoUrl: string | null }

async function fetchDoctor(name: string): Promise<Doctor | null> {
  try {
    const res = await fetch(`${API}/articles/person?name=${encodeURIComponent(name)}`, { next: { revalidate: 600 } })
    if (!res.ok) return null
    return ((await res.json()) as { doctor: Doctor | null }).doctor
  } catch { return null }
}

const PAGE_SIZE = 24
const TOPICS = [
  ['immunity', 'Immunity'], ['digestion', 'Digestion'], ['sleep', 'Sleep'],
  ['skin', 'Skin & hair'], ['joints', 'Joints'], ['stress', 'Stress'],
] as const

// Keeps the other filters when one of them changes.
function hrefWith(sp: SP, patch: SP): string {
  const qs = new URLSearchParams()
  // Changing a filter goes back to the first page.
  for (const [k, v] of Object.entries({ ...sp, page: undefined, ...patch })) if (v) qs.set(k, v)
  const s = qs.toString()
  return s ? `/articles?${s}` : '/articles'
}

// Uploaded pictures come in 1200/800/400 widths; cards need only the small ones.
function cardImage(url: string) {
  if (!url.endsWith('-1200.webp')) return { src: url }
  const base = url.slice(0, -'-1200.webp'.length)
  return { src: `${base}-800.webp`, srcSet: `${base}-400.webp 400w, ${base}-800.webp 800w` }
}

const shareHref = (a: Article) =>
  `https://wa.me/?text=${encodeURIComponent(`${a.title} https://ayurconnect.com/articles/${a.id}`)}`

async function fetchArticles(params: SP): Promise<{ articles: Article[]; total: number; pages: number }> {
  try {
    const qs = new URLSearchParams()
    if (params.category) qs.set('category', params.category)
    if (params.language) qs.set('language', params.language)
    if (params.search)   qs.set('search',   params.search)
    if (params.sort)     qs.set('sort',     params.sort)
    if (params.topic)    qs.set('topic',    params.topic)
    if (params.page)     qs.set('page',     params.page)
    if (params.series)   qs.set('series',   params.series)
    if (params.by)       qs.set('by',       params.by)
    qs.set('limit', String(PAGE_SIZE))
    const res = await fetch(`${API}/articles?${qs.toString()}`, { next: { revalidate: 60 } })
    if (!res.ok) return { articles: [], total: 0, pages: 0 }
    const data = await res.json() as { articles: Article[]; pagination?: { total: number; pages: number } }
    const list = data.articles ?? []
    return { articles: list, total: data.pagination?.total ?? list.length, pages: data.pagination?.pages ?? 1 }
  } catch { return { articles: [], total: 0, pages: 0 } }
}

async function fetchCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API}/articles/categories`, { next: { revalidate: 86400 } })
    if (!res.ok) return []
    return (await res.json()) as Category[]
  } catch { return [] }
}

export const metadata = {
  title: 'Ayurveda Articles — Benefits, Routines, Herbs, Seasonal Health',
  description: 'Curated Ayurveda reading: benefits of Ayurveda, daily routine (Dinacharya), best herbs, seasonal wellness (Ritucharya), Ayurveda for immunity + digestion + skincare. Evidence-grounded, written for patients.',
  alternates: { canonical: '/articles' },
  keywords: Array.from(new Set([
    ...AYURVEDA_KEYWORDS.blog,
    ...AYURVEDA_KEYWORDS.wellness.slice(0, 10),
    ...AYURVEDA_KEYWORDS.concepts.slice(0, 10),
    'ayurveda articles', 'ayurveda blog', 'ayurvedic knowledge base',
    'ayurveda research articles', 'classical ayurveda texts',
    'charaka samhita excerpts', 'ashtanga hridayam articles',
    'ritucharya seasonal ayurveda', 'dinacharya daily routine',
    'AyurConnect', 'AyurConnect Ayurveda',
  ])),
}

function previewOf(content: string, max = 220): string {
  const clean = content
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,4}\s+|\*\*|__|`/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  return clean.length > max ? clean.slice(0, max).trimEnd() + '…' : clean
}

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const [{ articles, total, pages }, categories] = await Promise.all([fetchArticles(sp), fetchCategories()])

  // The banner shows only on the unfiltered page: the newest article marked
  // "featured", otherwise the newest one that has a picture.
  const page = Math.max(1, Number(sp.page) || 1)
  const filtered = !!(sp.category || sp.language || sp.search || sp.sort || sp.topic || sp.series || sp.by || page > 1)
  const doctor = sp.by ? await fetchDoctor(sp.by) : null
  const byName = sp.by ? sp.by.replace(/^dr\.?\s*/i, '') : ''
  const banner = filtered
    ? undefined
    : articles.find((a) => a.isFeatured && a.featuredImage) ?? articles.find((a) => a.featuredImage)
  const cards = banner ? articles.filter((a) => a.id !== banner.id) : articles

  return (
    <>
      <GradientHero variant="green" size="md">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur rounded-full text-xs text-white/90 border border-white/20 mb-4">
            <BookOpen className="w-3 h-3" /> Knowledge library
          </span>
          <h1 className="text-3xl md:text-5xl text-white">Articles & Classical Texts</h1>
          <p className="text-white/70 mt-3">
            Curated Ayurveda reading — Charaka Samhita and Ashtanga Hridayam excerpts,
            modern research, seasonal regimens, and lifestyle guidance.
          </p>
        </div>
      </GradientHero>

      <Breadcrumbs items={[{ label: 'Articles' }]} />

      <div className="container mx-auto px-4 py-10">
        {sp.write && <SubmitArticle />}

        {sp.by && (
          <section className="mb-8 flex flex-wrap items-center gap-4 bg-white border border-gray-100 rounded-card shadow-card p-5">
            {doctor?.photoUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={doctor.photoUrl} alt="" className="w-20 h-20 rounded-full object-cover" />
            )}
            <div className="min-w-0">
              <h2 className="font-serif text-2xl text-ink">Dr. {byName}</h2>
              {doctor && <p className="text-sm text-muted">{[doctor.qualification, doctor.district].filter(Boolean).join(' · ')}</p>}
              <p className="text-sm text-muted">Articles written or reviewed</p>
              {doctor && <Link href={`/doctors/${doctor.id}`} className="inline-block mt-2 text-sm font-semibold text-kerala-700 hover:underline">View full profile →</Link>}
            </div>
          </section>
        )}

        {sp.series && (
          <p className="mb-6 text-sm">
            <strong className="font-serif text-xl text-ink">Series: {sp.series}</strong>{' '}
            <Link href="/articles" className="text-kerala-700 underline">Show all articles</Link>
          </p>
        )}

        {banner && (
          <section aria-label="Featured article" className="mb-8 grid md:grid-cols-2 bg-white rounded-card border border-gray-100 shadow-cardLg overflow-hidden">
            <Link href={`/articles/${banner.id}`} className="bg-kerala-50 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...cardImage(banner.featuredImage!)} sizes="(max-width: 768px) 100vw, 50vw" alt={banner.featuredImageAlt || banner.title} className="w-full h-72 md:h-96 object-contain" fetchPriority="high" />
            </Link>
            <div className="p-6 md:p-8 flex flex-col justify-center">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 mb-3">
                <Star className="w-3.5 h-3.5" /> Featured
              </span>
              <h2 className="font-serif text-2xl md:text-3xl text-ink leading-snug mb-3">{banner.title}</h2>
              {banner.content.trim() !== banner.title.trim() && (
                <p className="text-sm text-gray-600 line-clamp-4">{previewOf(banner.content, 320)}</p>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href={`/articles/${banner.id}`} className="px-4 py-2 rounded bg-kerala-700 text-white text-sm font-semibold hover:bg-kerala-800">Read more</Link>
                <a href={shareHref(banner)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#25D366] text-white text-sm font-semibold hover:opacity-90">
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </a>
              </div>
            </div>
          </section>
        )}

        <form action="/articles" method="get" role="search" className="mb-4 flex flex-wrap gap-2">
          {sp.category && <input type="hidden" name="category" value={sp.category} />}
          {sp.topic && <input type="hidden" name="topic" value={sp.topic} />}
          <input type="search" name="search" defaultValue={sp.search} placeholder="Search articles…" aria-label="Search articles" className="flex-1 min-w-[180px] border border-gray-200 rounded-md px-3 py-2 text-sm" />
          <select name="language" defaultValue={sp.language ?? ''} aria-label="Language" className="border border-gray-200 rounded-md px-3 py-2 text-sm bg-white">
            <option value="">All languages</option>
            <option value="en">English</option>
            <option value="ml">മലയാളം</option>
          </select>
          <select name="sort" defaultValue={sp.sort ?? ''} aria-label="Sort by" className="border border-gray-200 rounded-md px-3 py-2 text-sm bg-white">
            <option value="">Newest first</option>
            <option value="popular">Most read</option>
            <option value="oldest">Oldest first</option>
          </select>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-kerala-700 text-white text-sm font-semibold hover:bg-kerala-800">
            <Search className="w-4 h-4" /> Search
          </button>
        </form>

        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Health topic:</span>
          {TOPICS.map(([id, label]) => (
            <Link
              key={id}
              href={hrefWith(sp, { topic: sp.topic === id ? undefined : id })}
              aria-current={sp.topic === id ? 'true' : undefined}
              className={'px-3 py-1 rounded-full border ' + (sp.topic === id ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-amber-50')}
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Category filter strip */}
        <nav aria-label="Filter by category" className="mb-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 -mx-4 px-4">
            <Link
              href={hrefWith(sp, { category: undefined })}
              className={
                'shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm border transition-colors whitespace-nowrap ' +
                (!sp.category
                  ? 'bg-kerala-700 text-white border-kerala-700 shadow-sm'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-kerala-200 hover:bg-kerala-50')
              }
            >
              <BookOpen className="w-3.5 h-3.5" />
              All articles
            </Link>
            {categories.map((c) => {
              const tone = CATEGORY_TONE[c.id]
              const Icon = tone?.icon ?? BookOpen
              const active = sp.category === c.id
              return (
                <Link
                  key={c.id}
                  href={hrefWith(sp, { category: c.id })}
                  title={c.description}
                  className={
                    'shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm border transition-colors whitespace-nowrap ' +
                    (active
                      ? 'bg-kerala-700 text-white border-kerala-700 shadow-sm'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-kerala-200 hover:bg-kerala-50')
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  {c.name}
                </Link>
              )
            })}
          </div>
        </nav>

        <p className="text-sm text-muted mb-5">
          <strong className="text-ink">{total}</strong> article{total === 1 ? '' : 's'}
          {sp.search ? ` matching “${sp.search}”` : ''}
          {sp.category ? ` in ${categories.find((c) => c.id === sp.category)?.name ?? sp.category}` : ''}
        </p>

        {articles.length === 0 ? (
          <div className="text-center py-20 bg-white border border-gray-100 rounded-card">
            <div className="text-5xl mb-3">📜</div>
            <h3 className="text-lg font-semibold text-gray-900">No articles yet in this category.</h3>
            <p className="text-muted mt-1">
              Try <Link href="/articles" className="text-kerala-700 underline">all articles</Link>{' '}
              or browse the <Link href="/knowledge" className="text-kerala-700 underline">knowledge hub</Link>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {cards.map((a) => {
              const tone = CATEGORY_TONE[a.category]
              const Icon = tone?.icon ?? BookOpen
              return (
                <article key={a.id} className="group bg-white rounded-card border border-gray-100 shadow-card hover:shadow-cardLg transition-shadow overflow-hidden flex flex-col">
                  <Link href={`/articles/${a.id}`} className="flex flex-col flex-1">
                    {a.featuredImage && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img {...cardImage(a.featuredImage)} sizes="(max-width: 768px) 100vw, 33vw" alt={a.featuredImageAlt || a.title} loading="lazy" className="w-full aspect-square object-contain bg-kerala-50" />
                    )}
                    <div className="p-5 flex flex-col flex-1">
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${tone?.chip ?? 'bg-gray-200 text-gray-800'}`}>
                          <Icon className="w-3 h-3" /> {a.category.replace(/-/g, ' ')}
                        </span>
                        {a.language !== 'en' && (
                          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-mono">{a.language}</span>
                        )}
                      </div>
                      <h2 className="font-serif text-lg text-ink leading-snug mb-2 group-hover:text-kerala-700 transition-colors line-clamp-2">{a.title}</h2>
                      {a.content.trim() !== a.title.trim() && (
                        <p className="text-sm text-gray-600 line-clamp-3 flex-1">{previewOf(a.content)}</p>
                      )}
                      {a.source && (
                        <p className="text-xs text-gray-400 italic mt-3 pt-3 border-t border-gray-100">— {a.source}</p>
                      )}
                    </div>
                  </Link>
                  <a href={shareHref(a)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 py-2.5 border-t border-gray-100 text-xs font-semibold text-[#128C4B] hover:bg-emerald-50">
                    <MessageCircle className="w-3.5 h-3.5" /> Share on WhatsApp
                  </a>
                </article>
              )
            })}
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
            {page > 1 && <Link href={hrefWith(sp, { page: page === 2 ? undefined : String(page - 1) })} className="px-4 py-2 rounded border border-gray-200 bg-white hover:bg-kerala-50">← Previous</Link>}
            <span className="text-muted">Page {page} of {pages}</span>
            {page < pages && <Link href={hrefWith(sp, { page: String(page + 1) })} className="px-4 py-2 rounded border border-gray-200 bg-white hover:bg-kerala-50">Next →</Link>}
          </nav>
        )}

        <SavedArticles />

        <p className="mt-8 text-center text-sm text-muted">
          Are you a doctor? <Link href="/articles?write=1" className="text-kerala-700 font-semibold hover:underline">Write an article</Link>
        </p>
      </div>
    </>
  )
}
