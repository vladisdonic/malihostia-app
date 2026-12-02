'use client'

import { useState } from 'react'
import { sk } from '@/copy/sk'
import type { HotelSummary } from '@/lib/catalog/queries'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { familyScore } from '@/lib/search/filter'
import { AgeChip, FilterChip } from '@/components/search/Chips'
import { RankedHotelRow } from './RankedHotelRow'

export function CollectionList({ hotels, initialBand }: { hotels: HotelSummary[]; initialBand: AgeBand | null }) {
  const [band, setBand] = useState<AgeBand | null>(initialBand)
  const bands = band ? [band] : AGE_BANDS
  const ranked = [...hotels].sort((a, b) => (familyScore(b, bands) ?? -1) - (familyScore(a, bands) ?? -1))
  const ranks = ranked.reduce<(number | null)[]>((acc, h) => {
    const last = acc.filter((r): r is number => r !== null).length
    return [...acc, familyScore(h, bands) !== null ? last + 1 : null]
  }, [])

  return (
    <section className="lp-sec" style={{ gap: 24 }}>
      <div className="lp-sec" style={{ gap: 10 }}>
        <p className="mx-small font-semibold text-ink">{sk.collection.sortFor}</p>
        <div className="lp-ages" role="group" aria-label={sk.collection.sortGroup}>
          <FilterChip pressed={band === null} onClick={() => setBand(null)}>
            {sk.collection.allAges}
          </FilterChip>
          {AGE_BANDS.map((b) => (
            <AgeChip key={b} band={b} pressed={band === b} onClick={() => setBand(b)} hint={sk.ageBands[b].label}>
              {sk.region.ageLinks[b]}
            </AgeChip>
          ))}
        </div>
      </div>
      {ranked.length ? (
        <div className="lp-list" aria-live="polite">
          {ranked.map((h, i) => (
            <RankedHotelRow key={h.slug} hotel={h} rank={ranks[i]} band={band} />
          ))}
        </div>
      ) : (
        <p className="mx-body">{sk.collection.empty}</p>
      )}
    </section>
  )
}
