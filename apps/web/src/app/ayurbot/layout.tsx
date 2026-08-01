import type { Metadata } from 'next'

// The /ayurbot page is a client component (chat state + streaming handlers)
// so it cannot export `metadata` directly. Same pattern as /contact: a
// same-directory server-component layout carries the metadata for the
// segment, keeping page.tsx as the 'use client' chat surface.
export const metadata: Metadata = {
  title: 'AyurBot AI — Kerala Ayurveda Chat Assistant',
  description: "AyurBot answers Ayurveda questions from classical texts and verified doctor content. Free, private, in English + Malayalam. Start chatting with AyurBot now.",
  alternates: { canonical: '/ayurbot' },
  openGraph: {
    title: 'AyurBot AI — Ayurveda Chat Assistant',
    description: 'Free Ayurveda AI chat — classical texts + verified doctor content, English + Malayalam.',
    url: '/ayurbot',
    type: 'website',
  },
}

export default function AyurbotLayout({ children }: { children: React.ReactNode }) {
  return children
}
