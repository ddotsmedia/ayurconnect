import type { Metadata } from 'next'
import { GradientHero } from '@ayurconnect/ui'
import { Newspaper } from 'lucide-react'
import { breadcrumbLd, ldGraph, pageMetadata } from '../../lib/seo'
import { API_INTERNAL, srvFetch } from '../../lib/server-fetch'
import type { NewsArticle, NewsCategory } from '../../lib/types/platform'
import { NewsTicker } from '../../components/news/NewsTicker'
import { NewsCard } from '../../components/news/NewsCard'
import { NewsFilters } from '../../components/news/NewsFilters'
import { NewsletterSignup } from '../../components/news/NewsletterSignup'

export const metadata: Metadata = pageMetadata({
path: '/news',
title: 'Ayurveda News — Industry, Research, Policy',
description: 'Latest Ayurveda news from Kerala + the diaspora — industry, clinical research, AYUSH policy, community events, international recognition. Curated weekly.',
keywords: ['ayurveda news', 'AYUSH policy', 'kerala ayurveda', 'CCRAS research', 'BAMS news'],
})

// DB category values → NewsArticle category type
const CATEGORY_MAP: Record<string, NewsCategory> = {
announcement: 'Community',
industry: 'Industry',
event: 'Community',
guide: 'Research',
research: 'Research',
government: 'Government',
international: 'International',
community: 'Community',
}

type DbNewsPost = {
id: string; slug: string; title: string; excerpt: string
category: string; imageUrl: string | null
isHighlighted: boolean; viewCount: number
publishedAt: string | null; createdAt: string
author: { name: string | null } | null
}

function toArticle(p: DbNewsPost): NewsArticle {
return {
id: p.id,
slug: p.slug,
title: p.title,
excerpt: p.excerpt,
content: '',
category: CATEGORY_MAP[p.category.toLowerCase()] ?? 'Community',
author: p.author?.name ?? 'AyurConnect',
authorRole: 'Editorial Team',
publishedAt: p.publishedAt ?? p.createdAt,
updatedAt: p.publishedAt ?? p.createdAt,
tags: [p.category],
readTime: Math.max(2, Math.ceil(p.excerpt.length / 180)),
featured: p.isHighlighted,
breaking: false,
imageAlt: p.title,
source: '',
sourceUrl: '',
views: p.viewCount,
}
}

async function fetchNewsArticles(params: { category?: string; q?: string; sort?: string }): Promise<NewsArticle[]> {
try {
const qs = new URLSearchParams()
if (params.category && params.category !== 'All') qs.set('category', params.category)
if (params.q) qs.set('q', params.q)
if (params.sort) qs.set('sort', params.sort)
const res = await srvFetch(`${API_INTERNAL}/news-posts?${qs}`, { next: { revalidate: 300 } } as RequestInit & { timeoutMs?: number })
if (!res.ok) return []
const data = await res.json() as { items: DbNewsPost[] }
return (data.items ?? []).map(toArticle)
} catch { return [] }
}

export default async function NewsListPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string; sort?: string; tag?: string }> }) {
const sp = await searchParams
let items = await fetchNewsArticles({ category: sp.category, q: sp.q, sort: sp.sort })
if (sp.tag) items = items.filter((a) => a.tags.includes(sp.tag!))
switch (sp.sort) {
case 'views': items.sort((a, b) => b.views - a.views); break
case 'featured': items.sort((a, b) => Number(b.featured) - Number(a.featured)); break
default: items.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
}
const featured = items.filter((a) => a.featured).slice(0, 3)
const rest = items.filter((a) => !featured.includes(a))
const ld = ldGraph(breadcrumbLd([{ name: 'Home', url: '/' }, { name: 'News', url: '/news' }]))

return (
<>
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
<div className="fixed top-0 left-0 right-0 h-1 bg-gray-100 z-50">
<div id="reading-progress" className="h-full bg-kerala-700 transition-all" style={{ width: '0%' }} />
</div>
<NewsTicker articles={items} />

<GradientHero variant="green" size="md">
<div className="max-w-3xl mx-auto text-center">
<span className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur rounded-full text-xs text-white/90 border border-white/20 mb-4">
<Newspaper className="w-3 h-3" /> Curated Ayurveda news
</span>
<h1 className="font-serif text-4xl md:text-5xl text-white leading-tight">Ayurveda News</h1>
<p className="text-white/85 mt-3">Industry · research · policy · community · international.</p>
</div>
</GradientHero>

<section className="container mx-auto px-4 py-10 max-w-6xl">
{featured.length > 0 && (
<section className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
<div className="md:row-span-2">{featured[0] && <NewsCard article={featured[0]} variant="featured" />}</div>
{featured[1] && <NewsCard article={featured[1]} />}
{featured[2] && <NewsCard article={featured[2]} />}
</section>
)}

<NewsFilters />

{items.length === 0 ? (
<p className="text-sm text-muted text-center bg-white border border-gray-100 rounded-card p-8">No published news articles yet. Check back soon.</p>
) : rest.length === 0 ? (
<p className="text-sm text-muted text-center bg-white border border-gray-100 rounded-card p-8">No articles match.</p>
) : (
<>
<section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
{rest.slice(0, 6).map((a) => <NewsCard key={a.id} article={a} />)}
</section>
<NewsletterSignup />
{rest.length > 6 && (
<section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
{rest.slice(6).map((a) => <NewsCard key={a.id} article={a} />)}
</section>
)}
</>
)}
</section>

<script
// eslint-disable-next-line react/no-danger
dangerouslySetInnerHTML={{ __html: `
(function(){function u(){var d=document.documentElement,h=d.scrollHeight-d.clientHeight,p=h>0?(d.scrollTop/h)*100:0;var b=document.getElementById('reading-progress');if(b)b.style.width=p+'%';}window.addEventListener('scroll',u,{passive:true});u();})();
`}}
/>
</>
)
}
