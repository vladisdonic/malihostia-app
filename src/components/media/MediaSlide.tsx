import Image from 'next/image'
import { Scene, type SceneKind } from './Scene'

// A gallery slide: a real hotel photo when the editor uploaded one, the
// illustrated stand-in otherwise. Photos always carry their credit.

export interface PhotoView {
  url: string
  alt: string
  credit: string
}

export type Slide = { kind: SceneKind; label: string } | { photo: PhotoView; label: string }

export function MediaSlide({ slide, sizes, priority }: { slide: Slide; sizes: string; priority?: boolean }) {
  if ('kind' in slide) return <Scene kind={slide.kind} label={slide.label} />
  return (
    <figure className="media-photo">
      <Image src={slide.photo.url} alt={slide.photo.alt || slide.label} fill sizes={sizes} priority={priority} />
      {slide.photo.credit ? <figcaption className="media-credit">Foto: {slide.photo.credit}</figcaption> : null}
    </figure>
  )
}

/** Up to `count` slides: the hotel's photos first, illustrations fill the rest. */
export function slidesFor(photos: readonly PhotoView[], fallback: { kind: SceneKind; label: string }[], count: number): Slide[] {
  const real: Slide[] = photos.slice(0, count).map((p, i) => ({ photo: p, label: p.alt || fallback[i]?.label || '' }))
  return real.length ? real : fallback.slice(0, count)
}
