'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { sk } from '@/copy/sk'
import { Icon, type IconName } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'

// Navigation layer (glass): bottom tab bar on mobile, floating top capsule on
// desktop. Both become compact while scrolling down.

const TABS: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: '/', label: sk.nav.discover, icon: 'objavuj', match: (p) => p === '/' || p.startsWith('/region') || p.startsWith('/kolekcie') },
  { href: '/hladat', label: sk.nav.search, icon: 'hladat', match: (p) => p.startsWith('/hladat') || p.startsWith('/hotel') },
  { href: '/ucet/zoznamy', label: sk.nav.lists, icon: 'zoznamy', match: (p) => p.startsWith('/ucet/zoznamy') },
  { href: '/ucet', label: sk.nav.profile, icon: 'profil', match: (p) => p === '/ucet' || p.startsWith('/prihlasenie') },
]

function useCompactOnScroll(): boolean {
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y < 80) setCompact(false)
      else if (y > last + 4) setCompact(true)
      else if (y < last - 4) setCompact(false)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return compact
}

export function SiteNav() {
  const pathname = usePathname() ?? '/'
  const compact = useCompactOnScroll()

  return (
    <>
      <header className={cn('shell-mobile-head', (pathname.startsWith('/hladat') || pathname.startsWith('/hotel/')) && 'hidden')}>
        <Link className="mx-wordmark" href="/">
          {sk.brand.name}
        </Link>
      </header>
      <header className={cn('shell-top mh-glass', compact && 'is-compact')}>
        <Link className="mx-wordmark" href="/">
          {sk.brand.name}
        </Link>
        <nav className="shell-top-nav" aria-label={sk.nav.main}>
          <Link href="/" aria-current={TABS[0].match(pathname) ? 'page' : undefined}>
            {sk.nav.discover}
          </Link>
          <Link href="/hladat" aria-current={TABS[1].match(pathname) ? 'page' : undefined}>
            {sk.nav.search}
          </Link>
          <Link href="/ucet/zoznamy" aria-current={TABS[2].match(pathname) ? 'page' : undefined}>
            {sk.nav.lists}
          </Link>
          <Link className="is-premium" href="/premium" aria-current={pathname.startsWith('/premium') ? 'page' : undefined}>
            <Icon name="zamok" size={18} />
            {sk.nav.premium}
          </Link>
        </nav>
        <Link className="shell-round" href="/ucet" aria-label={sk.nav.profile}>
          <Icon name="profil" size={22} />
        </Link>
      </header>

      <nav
        className={cn('shell-tabbar mh-tabbar mh-glass', compact && 'is-compact', pathname.startsWith('/hotel/') && 'hidden')}
        aria-label={sk.nav.main}
      >
        {TABS.map((t) => {
          const active = t.match(pathname)
          return (
            <Link key={t.href} className={cn('mh-tab', active && 'is-active')} href={t.href} aria-current={active ? 'page' : undefined}>
              <Icon name={t.icon} size={22} />
              <span>{t.label}</span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}
