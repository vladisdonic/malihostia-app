import { sk } from '@/copy/sk'
import type { BandComparison } from '@/lib/hotelier/stats'

// "Váš Detský index vs. región" (Hotely prototype): the hotel's score per
// age band as ticks on the door frame, the region's median as a dashed mark.

const ORDER = ['13+', '7-12', '3-6', '0-2'] as const

function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0'
}

export function RegionCompare({ hotelName, region, bands, regionHotels, lowData }: { hotelName: string; region: string; bands: BandComparison[]; regionHotels: number; lowData: boolean }) {
  const t = sk.hotelier
  const byBand = new Map(bands.map((b) => [b.band, b]))
  const aria = ORDER.map((band) => {
    const b = byBand.get(band)!
    return `${sk.ageBands[band].label}: ${b.score ?? t.lowData}, ${t.median} ${b.median ?? '–'}`
  }).join('; ')
  return (
    <section className="hx-card" aria-labelledby="hxZarT">
      <div>
        <h2 className="mx-h3" id="hxZarT">
          {t.vsRegion(region)}
        </h2>
        <p className="mx-small">{t.vsRegionLead(regionHotels)}</p>
      </div>
      <svg className="hx-zar" viewBox="0 0 360 272" role="img" aria-label={`${hotelName}: ${aria}.`}>
        <rect className="lath" x="20" y="0" width="40" height="272" rx="3" />
        <path className="grain" d="M29 0c-2 60 3 110 0 170s2 80 0 102M44 0c2 50-2 100 1 150s-3 90-1 122M53 0c-1 40 2 80 0 130s1 100 0 142" />
        {ORDER.map((band, k) => {
          const b = byBand.get(band)!
          const y = 56 + k * 60
          const x2 = b.score !== null ? Math.round(70 + (b.score / 100) * 190) : null
          const mx = b.median !== null ? Math.round(70 + (b.median / 100) * 190) : null
          const nx = Math.max(x2 ?? 70, mx ?? 70) + 12
          return (
            <g key={band}>
              <text className="age" x="40" y={y - 10} textAnchor="middle">
                {sk.ageBands[band].label}
              </text>
              {x2 !== null ? (
                <path className={`mh-z-tick mh-z-${sk.ageBands[band].token}`} d={`M14 ${y + 0.6}Q${Math.round((14 + x2) / 2)} ${y - 1.6} ${x2} ${y + 0.4}`} />
              ) : (
                <path className="mh-z-unknown" d={`M14 ${y}H120`} />
              )}
              {mx !== null ? <line className="med" x1={mx} x2={mx} y1={y - 12} y2={y + 12} /> : null}
              <text className="num" x={nx} y={y + 7}>
                {b.score ?? '–'}
              </text>
              <text className="medt" x="72" y={y + 26}>
                {t.median} {b.median ?? '–'}
                {b.diff !== null ? (
                  <>
                    {' · '}
                    <tspan className={b.diff >= 0 ? 'diff up' : 'diff down'}>{signed(b.diff)}</tspan>
                  </>
                ) : null}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="hx-legend">
        <span>
          <i />
          {t.you}
        </span>
        <span>
          <i className="d" />
          {t.medianOf(region)}
        </span>
      </div>
      {lowData ? <p className="mx-small hx-ink">{t.lowDataNote}</p> : null}
    </section>
  )
}
