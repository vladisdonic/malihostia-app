import type { Metadata } from 'next'
import { sk } from '@/copy/sk'
import { requireUser } from '@/lib/auth/session'

export const metadata: Metadata = { title: { default: sk.hotelier.title, template: `%s · ${sk.hotelier.title}` }, robots: { index: false, follow: false } }

export default async function HotelierLayout({ children }: LayoutProps<'/hotelier'>) {
  await requireUser('/hotelier')
  return <div className="hx-area">{children}</div>
}
