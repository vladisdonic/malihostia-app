import Link from 'next/link'
import type { ReactNode } from 'react'
import { sk } from '@/copy/sk'
import type { AgeBand } from '@/lib/domain/types'
import { formatEur } from '@/lib/format/sk'
import { MediaSlide, type PhotoView } from '@/components/media/MediaSlide'
import { ZarubnaBadge } from '@/components/score/ZarubnaBadge'
import type { ScoresView } from '@/components/score/types'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/utils/cn'
import { CardGallery } from './CardGallery'

export interface HotelCardProps {
  href: string
  name: string
  /** "Obec · 4★" */
  place: string
  priceFrom: number | null
  scores: ScoresView
  band: AgeBand
  /** Up to three strongest points. */
  pros: string[]
  warning?: string | null
  scene: 'tatry' | 'bazen'
  /** Real photos replace the illustrated scenes when present. */
  photos?: PhotoView[]
  /** Save-to-list control (heart). */
  saveSlot?: ReactNode
  /** Compare checkbox (results page). */
  compareSlot?: ReactNode
  /** Swipeable photos with dots instead of a single photo. */
  gallery?: boolean
  /** Note shown instead of pros when the index has too little data. */
  lowDataNote?: string
  selected?: boolean
  id?: string
}

export function HotelCard({
  href,
  name,
  place,
  priceFrom,
  scores,
  band,
  pros,
  warning,
  scene,
  photos = [],
  saveSlot,
  compareSlot,
  gallery,
  lowDataNote,
  selected,
  id,
}: HotelCardProps) {
  return (
    <article className={cn('mh-card', selected && 'res-card-sel')} id={id}>
      <div className="mh-card-photo">
        {gallery ? (
          <CardGallery href={href} name={name} main={scene} photos={photos} />
        ) : (
          <Link href={href} tabIndex={-1} aria-hidden="true">
            <MediaSlide
              slide={photos[0] ? { photo: photos[0], label: `Fotka: ${name}` } : { kind: scene, label: `Fotka: ${name}` }}
              sizes="(min-width: 1024px) 33vw, 100vw"
            />
          </Link>
        )}
        <span className="mh-card-badge">
          <ZarubnaBadge scores={scores} band={band} />
        </span>
        {saveSlot ?? (
          <Link className="mh-iconbtn mh-glass" href={`/prihlasenie?dalej=${encodeURIComponent(href)}`} aria-label={sk.card.save}>
            <Icon name="srdce" size={22} />
          </Link>
        )}
      </div>
      <div className="mh-card-body">
        <div>
          <h3 className="mh-card-title">
            <Link href={href} className="text-ink no-underline hover:underline focus-visible:rounded-sm">
              {name}
            </Link>
          </h3>
          <p className="mh-card-meta">{place}</p>
        </div>
        {lowDataNote ? <p className="res-low">{lowDataNote}</p> : null}
        {pros.length ? (
          <ul className="mh-card-pros">
            {pros.map((p) => (
              <li key={p}>
                <Icon name="check" size={18} />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {warning ? (
          <p className="mh-card-warn">
            <Icon name="pozor" size={18} />
            <span>{warning}</span>
          </p>
        ) : null}
        <div className="mh-card-foot">
          <span className="mh-card-price">
            {priceFrom === null ? (
              'Cenu zatiaľ nemáme'
            ) : (
              <>
                {sk.card.from} <strong>{formatEur(priceFrom)}</strong> {sk.card.perNight}
              </>
            )}
          </span>
          {compareSlot}
        </div>
      </div>
    </article>
  )
}
