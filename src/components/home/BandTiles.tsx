'use client'

import Link from 'next/link'
import { sk } from '@/copy/sk'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { BandBars } from '@/components/score/ZarubnaBadge'
import { useBand } from './BandContext'
import type { BestPick } from './types'

export function BandTiles({ best }: { best: Partial<Record<AgeBand, BestPick>> }) {
  const { band, setBand } = useBand()
  const pick = best[band]
  return (
    <>
      <div className="home-tiles">
        {AGE_BANDS.map((b) => {
          const meta = sk.ageBands[b]
          return (
            <button
              key={b}
              type="button"
              className={`home-tile mh-band-${meta.token}`}
              aria-pressed={band === b}
              onClick={() => setBand(b)}
            >
              <svg viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true">
                <path className="mx-pencil" d="M3 6.2Q40 3.4 77 5.6" />
              </svg>
              <span className="home-tile-age">{meta.label}</span>
              <span className="home-tile-name">{meta.name}</span>
              {best[b] ? (
                <span className="home-tile-foot">
                  <span>
                    Najlepší: <b>{best[b]!.score}</b>
                  </span>
                  <span className="truncate">{best[b]!.name}</span>
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      {pick ? (
        <Link className="home-bestline" href={`/hotel/${pick.slug}`}>
          <BandBars scores={pick.scores} />
          <span className="mx-small flex-1">
            Najlepšie pre {sk.ageBands[band].label}: <b>{pick.name}</b>
          </span>
          <span className="home-best-num" style={{ fontSize: 22 }}>
            {pick.score}
          </span>
        </Link>
      ) : null}
    </>
  )
}
