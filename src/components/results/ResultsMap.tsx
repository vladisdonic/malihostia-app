'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { sk } from '@/copy/sk'
import type { AgeBand } from '@/lib/domain/types'
import { formatEur } from '@/lib/format/sk'
import { Scene } from '@/components/media/Scene'
import { Icon } from '@/components/ui/Icon'

// Stylised Slovakia map (design prototype) instead of tiles: pins sit on the
// same 600 × 300 coordinate space as the home map. The view box follows the
// container's aspect ratio so the outline is never distorted.

const OUTLINE =
  'M42 232C34 214 30 196 40 178L52 158 70 134 92 116 118 98 146 84 172 62 198 44 226 34 250 22 270 30 286 44 308 54 330 48 352 54 378 48 402 42 428 52 456 50 486 48 516 56 546 64 572 78 588 98 592 124 584 150 570 172 548 184 516 190 486 196 456 194 428 200 400 208 372 214 346 222 320 236 294 246 266 258 238 268 208 272 180 276 160 286 136 280 112 272 88 264 64 252Z'

export interface MapPin {
  slug: string
  name: string
  place: string
  /** Point on the 600 × 300 map. */
  x: number
  y: number
  score: number | null
  capped: boolean
  priceFrom: number | null
  scene: 'tatry' | 'bazen'
}

export interface MapFocus {
  cx: number
  cy: number
  /** Width and height of the area that should be visible. */
  w: number
  h: number
}

const MAX_ZOOM = 4
/** Minimum distance between pin centres in CSS px (touch target). */
const PIN_GAP = 46

/**
 * Pushes overlapping pins apart so every one stays tappable. Deterministic:
 * identical points are spread on a circle, then a few relaxation passes.
 */
export function declutter(points: { x: number; y: number }[], gap = PIN_GAP): { x: number; y: number }[] {
  const out = points.map((p) => ({ ...p }))
  for (let pass = 0; pass < 40; pass++) {
    let moved = false
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        let dx = out[j].x - out[i].x
        let dy = out[j].y - out[i].y
        let d = Math.hypot(dx, dy)
        if (d >= gap) continue
        if (d < 0.01) {
          const angle = (j * 2 * Math.PI) / Math.max(out.length, 3)
          dx = Math.cos(angle)
          dy = Math.sin(angle)
          d = 1
        }
        const push = (gap - d) / 2
        const ux = dx / d
        const uy = dy / d
        out[i].x -= ux * push
        out[i].y -= uy * push
        out[j].x += ux * push
        out[j].y += uy * push
        moved = true
      }
    }
    if (!moved) break
  }
  return out
}

export function ResultsMap({
  pins,
  focus,
  band,
  selected,
  onSelect,
  topSlot,
}: {
  pins: MapPin[]
  focus: MapFocus
  band: AgeBand
  selected: string | null
  onSelect: (slug: string) => void
  topSlot?: React.ReactNode
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 600, h: 300 })
  const [zoom, setZoom] = useState(1)
  const bandMeta = sk.ageBands[band]

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Fit the focus area to the container, then apply the zoom factor.
  const aspect = size.w / Math.max(size.h, 1)
  // Show the region with generous context (the prototype shows ~half the country).
  const baseW = Math.max(focus.w * 1.8, focus.h * aspect * 1.8, 260)
  const vbW = baseW / zoom
  const vbH = vbW / aspect
  const vb = { x: focus.cx - vbW / 2, y: focus.cy - vbH / 2, w: vbW, h: vbH }
  const sel = pins.find((p) => p.slug === selected)
  const placed = declutter(
    pins.map((p) => ({ x: ((p.x - vb.x) / vb.w) * size.w, y: ((p.y - vb.y) / vb.h) * size.h })),
  )

  return (
    <div className="res-maplayer">
      <div className="res-mapbox" ref={boxRef}>
        <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="none" aria-hidden="true">
          <path className="res-map-ghost" transform="translate(2.5 -2)" d={OUTLINE} />
          <path className="res-map-land" d={OUTLINE} />
          <path className="res-map-river" d="M46 240C72 258 112 272 162 290" />
          <path className="res-map-river" d="M300 70C250 86 214 96 196 130S150 190 132 236" />
          <path className="res-map-peaks" d="M318 42l7-11 7 11 5-8 7 10M372 36l6-9 6 9" />
        </svg>
        {pins.map((p, i) => {
          const pos = placed[i]
          const left = (pos.x / size.w) * 100
          const top = (pos.y / size.h) * 100
          if (left < -5 || left > 105 || top < -5 || top > 105) return null
          return (
            <button
              key={p.slug}
              type="button"
              className={`res-pin mh-band-${bandMeta.token}${p.score === null ? ' is-low' : ''}${p.capped ? ' is-cap' : ''}`}
              style={{ left: `${left}%`, top: `${top}%` }}
              aria-label={`${p.name}: ${p.score === null ? 'málo údajov' : `skóre ${p.score} pre ${bandMeta.label}`}${p.capped ? ', zastropené' : ''}`}
              aria-pressed={p.slug === selected}
              onClick={() => onSelect(p.slug)}
            >
              <span className="res-pin-dot">{p.score ?? '–'}</span>
            </button>
          )
        })}
      </div>

      {topSlot ? <div className="res-map-top">{topSlot}</div> : null}

      <div className="res-zoom mh-glass" role="group" aria-label={sk.results.zoomGroup}>
        <button type="button" aria-label={sk.results.zoomIn} disabled={zoom >= MAX_ZOOM} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z * 1.5))}>
          <Icon name="plus" size={20} />
        </button>
        <button type="button" aria-label={sk.results.zoomOut} disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z / 1.5))}>
          <svg className="mh-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M5 12h14" />
          </svg>
        </button>
      </div>

      <div className={`res-legend mh-glass mh-band-${bandMeta.token}`}>
        <i />
        {sk.results.legend(bandMeta.label)}
      </div>

      {sel ? (
        <Link className="res-mini" href={`/hotel/${sel.slug}`}>
          <span className="res-mini-ph">
            <Scene kind={sel.scene} />
          </span>
          <span className="min-w-0 flex-1">
            <b>{sel.name}</b>
            <span className="mx-small block">{sel.place}</span>
            <span className={`res-mini-score mh-band-${bandMeta.token}`}>
              <i />
              <span>{sel.score === null ? sk.zarubna.lowData : `${sel.score} pre ${bandMeta.label}`}</span>
              <span className="ml-auto font-medium text-ink-secondary">
                {sel.priceFrom !== null ? `od ${formatEur(sel.priceFrom)}` : ''}
              </span>
            </span>
          </span>
        </Link>
      ) : null}
    </div>
  )
}
