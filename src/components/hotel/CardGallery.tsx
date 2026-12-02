'use client'

import Link from 'next/link'
import { useState } from 'react'
import { MediaSlide, slidesFor, type PhotoView } from '@/components/media/MediaSlide'
import type { SceneKind } from '@/components/media/Scene'

/** Swipeable photo stand-ins with dots (3 slides). */
export function CardGallery({ href, name, main, photos = [] }: { href: string; name: string; main: 'tatry' | 'bazen'; photos?: PhotoView[] }) {
  const [index, setIndex] = useState(0)
  const fallback: { kind: SceneKind; label: string }[] = [
    { kind: main, label: `Fotka: ${name}` },
    { kind: 'izba', label: 'Fotka: rodinná izba' },
    { kind: main === 'bazen' ? 'tatry' : 'bazen', label: 'Fotka: okolie hotela' },
  ]
  const slides = slidesFor(photos, fallback, 3)
  return (
    <>
      {/* Focusable so keyboard users can scroll the photos (arrow keys). */}
      <div
        className="gal"
        role="region"
        aria-label={`Fotky: ${name}`}
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget
          const i = Math.round(el.scrollLeft / el.clientWidth)
          if (i !== index) setIndex(i)
        }}
      >
        {slides.map((s, i) => (
          <Link key={`${i}-${s.label}`} href={href} className="gal-slide" tabIndex={-1} aria-hidden="true">
            <MediaSlide slide={s} sizes="(min-width: 1024px) 33vw, 100vw" />
          </Link>
        ))}
      </div>
      <span className="gal-dots" aria-hidden="true">
        {slides.map((s, i) => (
          <i key={`${i}-${s.label}`} className={i === index ? 'on' : undefined} />
        ))}
      </span>
    </>
  )
}
