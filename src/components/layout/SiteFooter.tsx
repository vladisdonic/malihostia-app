import Link from 'next/link'
import { sk } from '@/copy/sk'

export function SiteFooter() {
  return (
    <footer className="shell-foot">
      <div className="flex flex-col gap-2 desktop:gap-2.5">
        <Link className="mx-wordmark w-fit" href="/">
          {sk.brand.name}
        </Link>
        <p className="mx-small">{sk.brand.footerTagline}</p>
      </div>
      <nav aria-label={sk.nav.footer}>
        <Link href="/pre-hotely">{sk.nav.forHotels}</Link>
        <Link href="/metodika">{sk.nav.methodology}</Link>
        <Link href="/kontakt">{sk.nav.contact}</Link>
        <Link href="/obchodne-podmienky">{sk.nav.terms}</Link>
        <Link href="/ochrana-sukromia">{sk.nav.privacy}</Link>
      </nav>
      <p className="mx-small shell-foot-legal">
        {sk.nav.copyright} ·{' '}
        <a className="mx-link" href="https://www.openstreetmap.org/copyright" rel="noreferrer">
          {sk.nav.osmCredit}
        </a>
      </p>
    </footer>
  )
}
