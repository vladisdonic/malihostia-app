import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { getViewer } from '@/lib/auth/session'
import { emailMatchesWebsite } from '@/lib/hotelier/claim'
import { getClaimableHotel, searchClaimableHotels } from '@/lib/hotelier/queries'
import { ClaimStepper, HotelierTop } from '@/components/hotelier/HotelierTop'
import { ClaimVerify } from '@/components/hotelier/ClaimVerify'
import { Icon } from '@/components/ui/Icon'

export const metadata: Metadata = { title: sk.forHotels.claim }

export default async function ClaimPage({ searchParams }: PageProps<'/hotelier/prevziat'>) {
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 80) : ''
  const hotelId = z.uuid().safeParse(sp.hotel)
  const viewer = await getViewer()
  if (!viewer) redirect('/prihlasenie?dalej=/hotelier/prevziat')

  const hotel = hotelId.success ? await getClaimableHotel(hotelId.data) : null
  if (hotel?.claimedBy === viewer.id) redirect(`/hotelier/${hotel.id}`)

  const t = sk.hotelier
  return (
    <>
      <HotelierTop />
      <div className="hx-claim">
        <div className="hx-claimbox">
          {hotel ? (
            <ClaimVerify
              hotel={{ id: hotel.id, name: hotel.name, host: hotel.host, taken: hotel.claimedBy !== null }}
              email={viewer.email}
              domainMatch={emailMatchesWebsite(viewer.email, hotel.website)}
            />
          ) : (
            <>
              <ClaimStepper step={0} />
              <h1 className="mx-h1">{t.findTitle}</h1>
              <form className="hx-search" role="search" action="/hotelier/prevziat">
                <label className="sr-only" htmlFor="hxQ">
                  {t.findLabel}
                </label>
                <input className="hx-input" id="hxQ" name="q" type="search" defaultValue={q} placeholder={t.findPlaceholder} autoComplete="off" minLength={2} required />
                <button className="mh-btn mh-btn-primary" type="submit">
                  {t.findSubmit}
                </button>
              </form>
              <Results q={q} />
            </>
          )}
        </div>
      </div>
    </>
  )
}

async function Results({ q }: { q: string }) {
  if (q.trim().length < 2) return null
  const hotels = await searchClaimableHotels(q)
  if (!hotels.length) return <p className="mx-small">{sk.hotelier.notFound}</p>
  return (
    <ul className="hx-results" aria-label={sk.hotelier.findTitle}>
      {hotels.map((h) => (
        <li key={h.id}>
          {h.claimedBy ? (
            <div className="hx-res is-off">
              <div>
                <b>{h.name}</b>
                <span className="mx-small">
                  {h.city} · {sk.hotelier.alreadyClaimed}
                </span>
              </div>
            </div>
          ) : (
            <Link className="hx-res" href={`/hotelier/prevziat?hotel=${h.id}`}>
              <div>
                <b>{h.name}</b>
                <span className="mx-small">
                  {h.city}
                  {h.region ? ` · ${h.region}` : ''}
                </span>
              </div>
              <Icon name="sipkaVpravo" size={20} />
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}
