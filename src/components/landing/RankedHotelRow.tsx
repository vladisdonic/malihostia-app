import Link from 'next/link'
import { sk } from '@/copy/sk'
import type { HotelSummary } from '@/lib/catalog/queries'
import { hotelPlace } from '@/lib/catalog/view'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { formatEur } from '@/lib/format/sk'
import { Icon } from '@/components/ui/Icon'
import { HotelThumb } from '@/components/media/HotelThumb'

/** Ranked hotel row for region and collection landing pages. */
export function RankedHotelRow({ hotel, rank, band }: { hotel: HotelSummary; rank: number | null; band: AgeBand | null }) {
  const bands = band ? [band] : AGE_BANDS
  const low = bands.every((b) => hotel.scores[b].score === null)
  return (
    <Link className="lp-hrow" href={`/hotel/${hotel.slug}`}>
      <span className="lp-ph">
        <HotelThumb hotel={hotel} />
      </span>
      <span className="lp-hrow-b">
        <span className="lp-rank">{low || rank === null ? 'Čakáme na údaje' : `${rank}.`}</span>
        <span className="lp-hrow-t">{hotel.name}</span>
        <span className="mx-small">{hotelPlace(hotel)}</span>
        <span className="lp-duo">
          {bands.map((b) => (
            <span key={b} className="lp-score">
              <b>{hotel.scores[b].score ?? '–'}</b>
              <span className={`lp-bandchip mh-band-${sk.ageBands[b].token}`}>
                <i />
                {sk.ageBands[b].label}
              </span>
            </span>
          ))}
        </span>
        {hotel.highlights[0] ? (
          <span className="mx-small text-ink">{hotel.highlights[0]}</span>
        ) : null}
        {hotel.warning ? (
          <span className="mx-warn">
            <Icon name="pozor" size={18} />
            <span>{hotel.warning}</span>
          </span>
        ) : null}
        {hotel.priceFrom !== null ? (
          <span className="mx-small">
            od <b className="mx-num text-ink" style={{ fontSize: 17 }}>{formatEur(hotel.priceFrom)}</b> / noc
          </span>
        ) : null}
      </span>
    </Link>
  )
}
