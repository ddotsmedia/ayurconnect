'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type NavItem = { href: string; label: string }

export function DashboardMobileNav({
  nav,
  adminLink,
}: {
  nav: NavItem[]
  adminLink?: boolean
}) {
  const pathname = usePathname() ?? ''

  return (
    <nav className="md:hidden sticky top-0 z-30 bg-white border-b shadow-sm">
      <div className="overflow-x-auto">
        <div className="flex gap-1 px-3 py-2 min-w-max">
          {nav.map((it) => {
            const active =
              it.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(it.href)
            return (
              <Link
                key={it.href}
                href={it.href}
                className={
                  active
                    ? 'whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold bg-kerala-700 text-white'
                    : 'whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium text-gray-600 hover:bg-kerala-50 hover:text-kerala-700'
                }
              >
                {it.label}
              </Link>
            )
          })}
          {adminLink && (
            <Link
              href="/admin"
              className="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium text-kerala-700 hover:bg-kerala-50"
            >
              Admin →
            </Link>
          )}
        </div>
      </div>
    </nav>
  )
}
