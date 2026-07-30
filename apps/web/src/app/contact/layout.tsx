import type { Metadata } from 'next'

// The /contact page is a client component (uses form state + handlers) so
// it cannot export `metadata` directly. Next.js lets a same-directory
// server-component layout carry the metadata for the segment, so we house
// it here and keep page.tsx as the 'use client' form.
export const metadata: Metadata = {
  title: 'Contact AyurConnect',
  description: 'Contact AyurConnect for Ayurveda doctor listings, hospital partnerships, or support. Reach our team via email, phone, or WhatsApp.',
  alternates: { canonical: '/contact' },
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
