'use client'

import Link from 'next/link'
import { useEffect, useMemo } from 'react'
import { sk } from '@/copy/sk'
import { familyAges } from '@/lib/domain/age'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { formatEur, kidsText } from '@/lib/format/sk'
import { activeBands } from '@/lib/search/filter'
import { searchToQuery } from '@/lib/search/params'
import { Scene } from '@/components/media/Scene'
import { useViewer } from '@/components/viewer/ViewerProvider'
import { useBand } from './BandContext'

export interface FavHotel {
  slug: string
  name: string
  city: string
  priceFrom: number | null
  scene: 'tatry' | 'bazen'
  scores: Record<AgeBand, number | null>
}

function mean(h: FavHotel, bands: readonly AgeBand[]): number {
  const v = bands.map((b) => h.scores[b])
  return v.some((x) => x === null) ? -1 : (v as number[]).reduce((a, b) => a + b, 0) / v.length
}

/** "Najlepšie hodnotené" for everyone, "Najlepšie pre vaše deti" with a family profile. */
export function FamilyFavs({ hotels }: { hotels: FavHotel[] }) {
  const { viewer } = useViewer()
  const { setBand } = useBand()
  const ages = useMemo(
    () => (viewer?.children?.length ? familyAges(viewer.children, new Date().toISOString().slice(0, 10)) : []),
    [viewer],
  )
  const personal = ages.length > 0
  const bands = personal ? activeBands(ages) : [...AGE_BANDS]
  const top = [...hotels].sort((a, b) => mean(b, bands) - mean(a, bands)).slice(0, 3)

  useEffect(() => {
    if (personal) setBand(bands[0])
    // Only when the family is first known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personal])

  const allHref = `/hladat${searchToQuery({ deti: ages })}`
  return (
    <section className="mx-wrap mx-section home-favs" aria-labelledby="home-favs">
      <div className="flex flex-col gap-1.5 desktop:gap-2">
        <p className="mx-eyebrow">{personal ? `Pre ${kidsText(ages)}` : 'Podľa Detského indexu'}</p>
        <h2 id="home-favs" className="mx-h2 mx-up">
          {personal ? 'Najlepšie pre vaše deti' : 'Najlepšie hodnotené'}
        </h2>
        <Link className="mx-link hidden desktop:inline-flex" href={allHref}>
          {personal ? 'Všetky hotely pre vaše deti' : 'Všetky hotely'}
        </Link>
      </div>
      <div className="home-favs-list">
        {top.map((h) => (
          <Link key={h.slug} className="home-fav" href={`/hotel/${h.slug}${searchToQuery({ deti: ages })}`}>
            <span className="home-fav-ph">
              <Scene kind={h.scene} />
            </span>
            <span className="min-w-0 flex-1">
              <b>{h.name}</b>
              <span className="mx-small block">
                {h.city}
                {h.priceFrom !== null ? ` · od ${formatEur(h.priceFrom)}` : ''}
              </span>
              <span className="home-fsc">
                {bands.map((b) => (
                  <span key={b} className={`mh-band-${sk.ageBands[b].token}`}>
                    <i />
                    {sk.ageBands[b].label} · {h.scores[b] ?? '–'}
                  </span>
                ))}
              </span>
            </span>
          </Link>
        ))}
      </div>
      <Link className="mx-link desktop:hidden" href={allHref}>
        {personal ? 'Všetky hotely pre vaše deti' : 'Všetky hotely'}
      </Link>
    </section>
  )
}
