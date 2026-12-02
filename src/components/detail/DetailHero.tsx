'use client'

import Link from 'next/link'
import { useState } from 'react'
import { sk } from '@/copy/sk'
import { MediaSlide, slidesFor, type PhotoView } from '@/components/media/MediaSlide'
import type { SceneKind } from '@/components/media/Scene'
import { Icon } from '@/components/ui/Icon'
import { SaveToList } from '@/components/lists/SaveToList'

export function DetailHero({ slug, name, main, place, photos = [] }: { slug: string; name: string; main: 'tatry' | 'bazen'; place: string; photos?: PhotoView[] }) {
  const [index, setIndex] = useState(0)
  const [toast, setToast] = useState(false)
  const other: SceneKind = main === 'bazen' ? 'tatry' : 'bazen'
  const fallback: { kind: SceneKind; label: string }[] = [
    { kind: main, label: `Fotka 1 z 5: ${name}` },
    { kind: 'izba', label: 'Fotka 2 z 5: rodinná izba' },
    { kind: other, label: 'Fotka 3 z 5: okolie hotela' },
    { kind: 'izba', label: 'Fotka 4 z 5: herňa' },
    { kind: 'tatry', label: 'Fotka 5 z 5: výhľad' },
  ]
  const slides = slidesFor(photos, fallback, 5)

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setToast(true)
      window.setTimeout(() => setToast(false), 1800)
    } catch {
      // The user cancelled the share sheet or clipboard access was denied.
    }
  }

  const buttons = (
    <div className="det-floatbtns">
      <Link className="det-gbtn det-back mh-glass mh-glass-strong" href="/hladat" aria-label={sk.detail.back}>
        <Icon name="sipkaVlavo" size={22} />
      </Link>
      <div className="flex gap-2">
        <SaveToList
          hotelSlug={slug}
          hotelName={name}
          place={place}
          className="det-gbtn mh-glass mh-glass-strong"
          label={sk.detail.save}
        />
        <button className="det-gbtn mh-glass mh-glass-strong" type="button" aria-label={sk.detail.share} onClick={share}>
          <Icon name="zdielat" size={20} />
          <span className="det-gbtn-label">{sk.detail.share}</span>
        </button>
      </div>
    </div>
  )

  return (
    <>
      <div className="det-hero">
        <div
          className="gal"
          role="region"
          aria-label={sk.detail.gallery(slides.length)}
          tabIndex={0}
          onScroll={(e) => {
            const el = e.currentTarget
            const i = Math.round(el.scrollLeft / el.clientWidth)
            if (i !== index) setIndex(i)
          }}
        >
          {slides.map((s, i) => (
            <div key={`${i}-${s.label}`} className="gal-slide">
              <MediaSlide slide={s} sizes="100vw" priority={i === 0} />
            </div>
          ))}
        </div>
        <span className="det-count mh-glass mh-glass-strong" aria-hidden="true">
          {index + 1} / {slides.length}
        </span>
      </div>
      <div className="det-mosaic">
        {slides.map((s, i) => (
          <div key={`${i}-${s.label}`} className="det-tile">
            <MediaSlide slide={s} sizes={i === 0 ? '(min-width: 1024px) 50vw, 100vw' : '25vw'} />
          </div>
        ))}
        {buttons}
      </div>
      <div className="desktop:hidden">{buttons}</div>
      {toast ? (
        <div className="det-toast" role="status">
          {sk.detail.shared}
        </div>
      ) : null}
    </>
  )
}
