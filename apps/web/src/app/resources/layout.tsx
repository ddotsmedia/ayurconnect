import type { ReactNode } from 'react'

// Reserved for future resources-scoped shared UI (breadcrumb, TOC sidebar).
// Kept as a pass-through today so /resources/* pages inherit root layout.
export default function ResourcesLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
