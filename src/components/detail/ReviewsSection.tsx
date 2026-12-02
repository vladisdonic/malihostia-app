'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { sk } from '@/copy/sk'
import type { ReviewView } from '@/lib/catalog/queries'
import { ageBandForAge } from '@/lib/domain/age'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { kidsText, plural } from '@/lib/format/sk'
import { FilterChip } from '@/components/search/Chips'

const MONTHS = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december']

function stayMonth(iso: string): string {
  const [y, m] = iso.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

export function ReviewsSection({ reviews, rating, slug }: { reviews: ReviewView[]; rating: number | null; slug: string }) {
  const [filter, setFilter] = useState<AgeBand | 'all'>('all')
  const shown = reviews.filter((r) => filter === 'all' || r.kidsAges.some((a) => ageBandForAge(a) === filter))
  const count = `${reviews.length} ${plural(reviews.length, 'recenzia', 'recenzie', 'recenzií')}`

  return (
    <section className="det-sec" aria-labelledby="det-reviews" style={{ gap: 16 }}>
      <h2 id="det-reviews" className="mx-h2">
        {sk.detail.reviewsTitle}
      </h2>
      {reviews.length === 0 || rating === null ? (
        <p className="mx-body">{sk.detail.reviewsEmpty}</p>
      ) : (
        <>
          <div className="det-rsum">
            <b>{rating.toLocaleString('sk-SK', { minimumFractionDigits: 1 })}</b>
            <p className="mx-small pb-1">
              {sk.detail.reviewsSummary(count)}
              <br />
              {sk.detail.reviewsVerified}
            </p>
          </div>
          <fieldset className="det-field">
            <legend className="det-k mb-2">{sk.detail.reviewsAge}</legend>
            <div className="det-chips">
              <FilterChip pressed={filter === 'all'} onClick={() => setFilter('all')}>
                {sk.detail.reviewsAll}
              </FilterChip>
              {AGE_BANDS.map((b) => (
                <FilterChip key={b} pressed={filter === b} onClick={() => setFilter(b)}>
                  {sk.ageBands[b].label}
                </FilterChip>
              ))}
            </div>
          </fieldset>
          <div aria-live="polite" className="flex flex-col gap-4">
            {shown.length === 0 ? <p className="mx-small">{sk.detail.reviewsNone}</p> : null}
            {shown.map((r) => (
              <figure key={r.id} className="det-review">
                <div className="det-rhead">
                  <b>
                    {r.authorName ?? 'Rodič'}, {kidsText(r.kidsAges)}
                  </b>
                  <span className="det-stars">{sk.detail.stars(r.rating)}</span>
                </div>
                <p className="mx-small" style={{ marginTop: -8 }}>
                  {sk.detail.reviewStay(stayMonth(r.stayMonth))}
                </p>
                {r.text ? <blockquote style={{ whiteSpace: 'pre-line' }}>{r.text}</blockquote> : null}
                {r.photos.length ? (
                  <div className="det-rphotos">
                    {r.photos.map((url, k) => (
                      <span key={url} className="det-rphoto">
                        <Image src={url} alt={`Fotka od rodiča ${k + 1}`} fill sizes="120px" />
                      </span>
                    ))}
                  </div>
                ) : null}
              </figure>
            ))}
          </div>
        </>
      )}
      <p className="mx-small">{sk.seo.reviewDisclosure}</p>
      <div className="det-rwrite">
        <p className="mx-small">{sk.review.writeLead}</p>
        <Link className="mh-btn mh-btn-secondary mh-btn-sm no-underline w-fit" href={`/recenzia/${slug}`}>
          {sk.review.write}
        </Link>
      </div>
    </section>
  )
}
