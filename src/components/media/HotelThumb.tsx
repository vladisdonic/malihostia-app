import type { HotelSummary } from '@/lib/catalog/queries'
import { hotelScene } from '@/lib/catalog/view'
import { MediaSlide } from './MediaSlide'

/** Hotel thumbnail: its main photo, or the illustrated stand-in. */
export function HotelThumb({ hotel, label, sizes = '160px' }: { hotel: Pick<HotelSummary, 'freeValues' | 'photos' | 'name'>; label?: string; sizes?: string }) {
  const text = label ?? `Fotka: ${hotel.name}`
  return <MediaSlide slide={hotel.photos[0] ? { photo: hotel.photos[0], label: text } : { kind: hotelScene(hotel), label: text }} sizes={sizes} />
}
