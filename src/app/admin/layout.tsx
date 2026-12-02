import type { Metadata } from 'next'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { requireEditor } from '@/lib/auth/editor'

export const metadata: Metadata = { title: { default: sk.admin.title, template: `%s · ${sk.admin.title}` }, robots: { index: false, follow: false } }

export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  const editor = await requireEditor()
  return (
    <div className="adm">
      <header className="adm-top">
        <Link href="/admin/hotely" className="adm-brand">
          Malí hostia · {sk.admin.title}
        </Link>
        <nav className="adm-nav" aria-label={sk.admin.title}>
          <Link href="/admin/hotely">{sk.admin.nav.hotels}</Link>
          <Link href="/admin/import">{sk.admin.nav.import}</Link>
          <Link href="/admin/okolie">{sk.admin.nav.surroundings}</Link>
          <Link href="/admin/recenzie">{sk.admin.nav.reviews}</Link>
          <Link href="/admin/nahlasenia">{sk.admin.nav.reports}</Link>
          <Link href="/admin/hotelieri">{sk.admin.nav.claims}</Link>
          <Link href="/admin/obsah">{sk.seo.adminTitle}</Link>
          <Link href="/admin/metodika">{sk.admin.nav.methodology}</Link>
          <Link href="/">{sk.admin.nav.site}</Link>
        </nav>
        <span className="mx-small">{editor.email}</span>
      </header>
      <main className="adm-main">{children}</main>
    </div>
  )
}
