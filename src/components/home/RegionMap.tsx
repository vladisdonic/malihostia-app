'use client'

import { useState } from 'react'
import { sk } from '@/copy/sk'
import { hotelCount } from '@/lib/format/sk'
import { ButtonLink } from '@/components/ui/Button'
import { BandBars } from '@/components/score/ZarubnaBadge'
import { useBand } from './BandContext'
import type { MapRegion } from './types'

const OUTLINE =
  'M42 232C34 214 30 196 40 178L52 158 70 134 92 116 118 98 146 84 172 62 198 44 226 34 250 22 270 30 286 44 308 54 330 48 352 54 378 48 402 42 428 52 456 50 486 48 516 56 546 64 572 78 588 98 592 124 584 150 570 172 548 184 516 190 486 196 456 194 428 200 400 208 372 214 346 222 320 236 294 246 266 258 238 268 208 272 180 276 160 286 136 280 112 272 88 264 64 252Z'

export function RegionMap({ regions }: { regions: MapRegion[] }) {
  const { band } = useBand()
  const [selected, setSelected] = useState(() => [...regions].sort((a, b) => b.count - a.count)[0]?.slug)
  const region = regions.find((r) => r.slug === selected) ?? regions[0]
  const bandMeta = sk.ageBands[band]
  if (!region) return null
  const best = region.best[band]

  return (
    <div className="home-mapgrid">
      <div className="home-map mt-1">
        <svg viewBox="0 0 600 300" aria-hidden="true">
          <path className="home-map-ghost" transform="translate(2.5 -2)" d={OUTLINE} />
          <path className="home-map-land mx-pencil" d={OUTLINE} />
          <path className="home-map-river mx-pencil" d="M46 240C72 258 112 272 162 290" />
          <path className="home-map-river mx-pencil" d="M300 70C250 86 214 96 196 130S150 190 132 236" />
          <path className="home-map-peaks" d="M318 42l7-11 7 11 5-8 7 10M372 36l6-9 6 9" />
          <text className="home-map-note" x="584" y="136" textAnchor="end">
            východ práve dopĺňame
          </text>
        </svg>
        {regions.map((r) => {
          const b = r.best[band]
          return (
            <button
              key={r.slug}
              type="button"
              className={`home-pin mh-band-${bandMeta.token}${b ? '' : ' is-low'}`}
              style={{ left: `${r.left}%`, top: `${r.top}%` }}
              aria-label={`${r.name}: ${b ? `najlepšie skóre ${b.score} pre ${bandMeta.label}` : 'málo údajov'}`}
              aria-pressed={r.slug === region.slug}
              onClick={() => setSelected(r.slug)}
            >
              <span className="home-pin-dot">{b ? b.score : '–'}</span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-col gap-5">
        <div className="mx-card mx-4 desktop:mx-0">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="mx-title-card">{region.name}</h3>
            <span className="mx-small mx-num">{hotelCount(region.count)}</span>
          </div>
          {best ? (
            <a className="home-best" href={`/hotel/${best.slug}`}>
              <BandBars scores={best.scores} />
              <span className="flex min-w-0 flex-col">
                <span className="mx-small">Najlepší pre {bandMeta.label}</span>
                <span className="truncate" style={{ font: '650 16px/22px var(--font-sans)' }}>
                  {best.name}
                </span>
              </span>
              <span className="home-best-num">{best.score}</span>
            </a>
          ) : (
            <p className="mx-body" style={{ fontSize: 15, lineHeight: '22px' }}>
              O hoteloch v tomto regióne zatiaľ vieme málo. Boli ste v niektorom? Pomôžte ostatným rodičom.
            </p>
          )}
          <ButtonLink variant="secondary" href={`/region/${region.slug}`}>
            Hotely v regióne {region.name}
          </ButtonLink>
        </div>
        <ul className="home-rlist" aria-label="Regióny">
          {regions.map((r) => (
            <li key={r.slug}>
              <button type="button" className="home-rrow" aria-pressed={r.slug === region.slug} onClick={() => setSelected(r.slug)}>
                <span>{r.name}</span>
                <span>{hotelCount(r.count)}</span>
                <b>{r.best[band]?.score ?? '–'}</b>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
