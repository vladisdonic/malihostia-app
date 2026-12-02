import type { HotelSummary } from '@/lib/catalog/queries'
import { HotelThumb } from '@/components/media/HotelThumb'

export function ListCollage({ hotels, height }: { hotels: HotelSummary[]; height?: number }) {
  const tiles = [0, 1, 2].map((i) => hotels[i])
  return (
    <span className="ls-collage" aria-hidden="true" style={height ? { height } : undefined}>
      {tiles.map((h, i) => (
        <span key={i} className={h ? undefined : 'is-empty'}>
          {h ? <HotelThumb hotel={h} /> : null}
        </span>
      ))}
    </span>
  )
}
