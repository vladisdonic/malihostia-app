import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { requireUser } from '@/lib/auth/session'
import { formatDateRange } from '@/lib/format/sk'
import { getHotelierDashboard } from '@/lib/hotelier/queries'
import { GapsList } from '@/components/hotelier/GapsList'
import { RegionCompare } from '@/components/hotelier/RegionCompare'
import { StatsCard } from '@/components/hotelier/StatsCard'
import { ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'

export const metadata: Metadata = { title: sk.hotelier.overview }

export default async function HotelierDashboardPage({ params, searchParams }: PageProps<'/hotelier/[id]'>) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  if (!z.uuid().safeParse(id).success) notFound()
  const user = await requireUser(`/hotelier/${id}`)
  const days = sp.dni === '90' ? 90 : 30
  const d = await getHotelierDashboard(id, user.id, days)
  if (!d) notFound()

  const t = sk.hotelier
  const openGaps = d.gaps.filter((g) => !g.pending).length
  return (
    <div className="hx-dash">
      <aside className="hx-side">
        <Link className="mx-wordmark" href="/pre-hotely">
          {sk.brand.name}
        </Link>
        <div className="hx-sidehotel">
          <span className="mx-small">{t.yourProfile}</span>
          <b>{d.hotel.name}</b>
          <span className="mx-small">
            {d.hotel.city}
            {d.hotel.region ? ` · ${d.hotel.region}` : ''}
          </span>
        </div>
        <ul className="hx-navlist">
          <li>
            <a className="hx-navlink is-active" href="#prehlad" aria-current="page">
              <svg className="mh-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
              {t.nav.overview}
            </a>
          </li>
          <li>
            <a className="hx-navlink" href="#medzery">
              <svg className="mh-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M4 20h4L19 9l-4-4L4 16Z" />
              </svg>
              {t.nav.data}
              {openGaps ? <span className="hx-cnt">{openGaps}</span> : null}
            </a>
          </li>
          {d.hotel.otherHotels.map((h) => (
            <li key={h.id}>
              <Link className="hx-navlink" href={`/hotelier/${h.id}`}>
                <Icon name="sipkaVpravo" size={20} />
                {h.name}
              </Link>
            </li>
          ))}
          <li>
            <Link className="hx-navlink" href="/hotelier/prevziat">
              <Icon name="plus" size={20} />
              {t.nav.otherHotel}
            </Link>
          </li>
        </ul>
        <p className="mx-small hx-help">{t.nav.help}</p>
      </aside>

      <main className="hx-dmain" id="prehlad">
        <div className="hx-dhead">
          <div className="hx-stack">
            <p className="mx-eyebrow">{t.window(d.days, formatDateRange(d.from, d.to))}</p>
            <h1 className="mx-h1">{t.overview}</h1>
          </div>
          <div className="hx-row">
            <nav className="hx-seg" aria-label={t.windowSwitch}>
              {([30, 90] as const).map((n) => (
                <Link key={n} href={n === 30 ? `/hotelier/${d.hotel.id}` : `/hotelier/${d.hotel.id}?dni=90`} aria-current={d.days === n ? 'page' : undefined} scroll={false}>
                  {n} dní
                </Link>
              ))}
            </nav>
            <ButtonLink variant="secondary" href={`/hotel/${d.hotel.slug}`}>
              {t.viewAsParent}
            </ButtonLink>
          </div>
        </div>

        <div className="hx-dgrid">
          <StatsCard series={d.series} totals={d.totals} weeks={d.weeks} />
          <RegionCompare hotelName={d.hotel.name} region={d.hotel.region} bands={d.bands} regionHotels={d.regionHotels} lowData={d.lowData} />
        </div>

        <GapsList hotelId={d.hotel.id} gaps={d.gaps} known={d.known} parameters={d.parameters} />
      </main>
    </div>
  )
}
