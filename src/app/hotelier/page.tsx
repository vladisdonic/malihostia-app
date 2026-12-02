import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { sk } from '@/copy/sk'
import { requireUser } from '@/lib/auth/session'
import { formatDate, slovakDate } from '@/lib/format/sk'
import { getHotelierHome } from '@/lib/hotelier/queries'
import { HotelierTop } from '@/components/hotelier/HotelierTop'
import { ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'

export const metadata: Metadata = { title: sk.hotelier.title }

export default async function HotelierHomePage() {
  const user = await requireUser('/hotelier')
  const home = await getHotelierHome(user.id)
  // One hotel and nothing pending: straight to its dashboard.
  if (home.owned.length === 1 && !home.claims.length) redirect(`/hotelier/${home.owned[0].id}`)
  if (!home.owned.length && !home.claims.length) redirect('/hotelier/prevziat')

  const t = sk.hotelier
  return (
    <>
      <HotelierTop />
      <div className="hx-claim">
        <div className="hx-claimbox">
          <h1 className="mx-h1">{t.title}</h1>
          {home.owned.length ? (
            <ul className="hx-results" aria-label={t.yourProfile}>
              {home.owned.map((h) => (
                <li key={h.id}>
                  <Link className="hx-res" href={`/hotelier/${h.id}`}>
                    <div>
                      <b>{h.name}</b>
                      <span className="mx-small">{h.city}</span>
                    </div>
                    <Icon name="sipkaVpravo" size={20} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mx-body">{t.noHotels}</p>
          )}
          {home.claims.length ? (
            <section className="hx-stack" aria-labelledby="hxClaims">
              <h2 className="mx-h3" id="hxClaims">
                {t.yourClaims}
              </h2>
              <ul className="hx-results">
                {home.claims.map((c) => (
                  <li key={c.id} className="hx-res is-off">
                    <div>
                      <b>{c.hotelName}</b>
                      <span className="mx-small">
                        {c.status === 'pending' ? t.claimPending : t.claimRejected} · {formatDate(slovakDate(c.createdAt))}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <ButtonLink variant="secondary" href="/hotelier/prevziat" className="w-fit">
            {t.nav.otherHotel}
          </ButtonLink>
        </div>
      </div>
    </>
  )
}
