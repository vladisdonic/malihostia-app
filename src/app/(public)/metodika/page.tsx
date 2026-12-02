import { pageMetadata } from '@/lib/seo/metadata'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { CatalogUnavailableError, getAttributes, listHotels, type HotelSummary } from '@/lib/catalog/queries'
import { METHODOLOGY_VERSION } from '@/lib/domain/methodology'
import { AGE_BANDS, type AttributeDefinition } from '@/lib/domain/types'
import { VerificationDot } from '@/components/hotel/ParameterRow'
import { WeightsChart } from '@/components/method/WeightsChart'

export const revalidate = 3600

export const metadata = pageMetadata('/metodika', 'Metodika Detského indexu', sk.method.lead)

async function load(): Promise<{ hotels: HotelSummary[]; attributes: AttributeDefinition[] }> {
  try {
    const [hotels, attributes] = await Promise.all([listHotels(), getAttributes()])
    return { hotels, attributes }
  } catch (err) {
    if (err instanceof CatalogUnavailableError) return { hotels: [], attributes: [] }
    throw err
  }
}

export default async function MethodologyPage() {
  const { hotels, attributes } = await load()
  const dealbreaker = attributes.find((a) => a.dealbreaker)?.dealbreaker
  // Real examples from the catalogue, not made-up numbers.
  const capped = hotels.find((h) => h.scores['0-2'].cappedBy.length > 0 && h.scores['0-2'].score !== null)
  const low = hotels.find((h) => AGE_BANDS.every((b) => h.scores[b].score === null))
  const lowCoverage = low ? Math.round((AGE_BANDS.reduce((s, b) => s + low.scores[b].coverage, 0) / 4) * 100) : null

  return (
    <div className="met">
      <section className="met-sec met-head">
        <p className="mx-eyebrow">{sk.method.eyebrow}</p>
        <h1 className="met-h1">{sk.method.title}</h1>
        <p className="met-lead">{sk.method.lead}</p>
        <span className="mx-hand" style={{ alignSelf: 'flex-end', transform: 'rotate(-3deg)', marginTop: -4 }}>
          {sk.method.hand}
        </span>
      </section>

      <section className="met-sec met-two" id="vahy">
        <div className="met-sec met-intro">
          <h2 className="mx-h2 mx-h2-lg">{sk.method.weightsTitle}</h2>
          <p className="mx-body">{sk.method.weightsBody(attributes.length || 60)}</p>
        </div>
        <div className="met-sec">
          <WeightsChart />
        </div>
      </section>

      <section className="met-sec met-two" id="overenie">
        <div className="met-sec met-intro">
          <h2 className="mx-h2 mx-h2-lg">{sk.method.sourcesTitle}</h2>
          <p className="mx-body">{sk.method.sourcesBody}</p>
          <p className="mx-body">
            {sk.method.osmNote}{' '}
            <a className="mx-link" href="https://www.openstreetmap.org/copyright" rel="noreferrer">
              {sk.method.osmLink}
            </a>
          </p>
        </div>
        <ul className="met-states">
          {(['verified', 'hotel_claimed', 'parents_reported', 'computed', 'unknown'] as const).map((v) => (
            <li key={v}>
              <VerificationDot status={v} />
              <div>
                <b>{sk.verification[v]}</b>
                <span>{sk.verificationMethod[v]}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {dealbreaker ? (
        <section className="met-sec met-two" id="stropy">
          <div className="met-sec met-intro">
            <h2 className="mx-h2 mx-h2-lg">{sk.method.capTitle}</h2>
            <p className="mx-body">{sk.method.capBody(dealbreaker.cap)}</p>
          </div>
          {capped ? (
            <svg
              className="met-mini"
              viewBox="0 0 340 150"
              role="img"
              aria-label={`Príklad stropu: ${capped.name}, skóre ${capped.scores['0-2'].score} pre 0–2, strop ${dealbreaker.cap}.`}
            >
              <rect x="10" y="0" width="34" height="150" rx="3" fill="var(--zarubna)" />
              <text className="t" x="27" y="46" textAnchor="middle">
                0–2
              </text>
              <path
                d={`M4 60Q${60 + capped.scores['0-2'].score! * 0.9} 58 ${60 + capped.scores['0-2'].score! * 1.8} 60`}
                fill="none"
                stroke="var(--pupava)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <line x1={60 + dealbreaker.cap * 1.8} x2={60 + dealbreaker.cap * 1.8} y1="46" y2="78" stroke="var(--pozor)" strokeWidth="2" strokeDasharray="3 3" />
              <text className="n" x={72 + capped.scores['0-2'].score! * 1.8} y="70">
                {capped.scores['0-2'].score}
              </text>
              <text className="c" x="60" y="104">
                {sk.method.capExample(dealbreaker.cap, dealbreaker.reason)}
              </text>
              <text className="l" x="60" y="128">
                {capped.name}, {capped.city}
              </text>
            </svg>
          ) : null}
        </section>
      ) : null}

      <section className="met-sec met-two" id="malo">
        <div className="met-sec met-intro">
          <h2 className="mx-h2 mx-h2-lg">{sk.method.lowTitle}</h2>
          <p className="mx-body">{sk.method.lowBody}</p>
        </div>
        {low && lowCoverage !== null ? (
          <svg className="met-mini" viewBox="0 0 340 120" role="img" aria-label={`Príklad: ${low.name}, málo údajov, skóre neukážeme.`}>
            <rect x="10" y="0" width="34" height="120" rx="3" fill="var(--zarubna)" />
            <text className="t" x="27" y="40" textAnchor="middle">
              0–2
            </text>
            <path d="M4 56H170" fill="none" stroke="var(--nezname)" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" />
            <text className="l" x="182" y="61">
              {sk.zarubna.lowData}
            </text>
            <text className="l" x="60" y="100">
              {sk.method.lowExample(low.name, lowCoverage)}
            </text>
          </svg>
        ) : null}
      </section>

      <section className="met-sec met-two" id="nezavislost">
        <div className="met-sec met-intro">
          <h2 className="mx-h2 mx-h2-lg">{sk.method.independenceTitle}</h2>
        </div>
        <div className="met-quote">
          <p className="big">{sk.method.independenceBig}</p>
          <p className="mx-body text-ink">{sk.method.independenceBody}</p>
        </div>
      </section>

      <section className="met-sec met-two" id="aktualizacia">
        <div className="met-sec met-intro">
          <h2 className="mx-h2 mx-h2-lg">{sk.method.updatesTitle}</h2>
        </div>
        <div className="met-sec">
          <p className="mx-body">{sk.method.updatesBody}</p>
          <div className="flex flex-wrap gap-x-4">
            <Link className="mx-link" href="/kontakt">
              {sk.method.report}
            </Link>
            <Link className="mx-link" href="/pre-hotely">
              {sk.method.owner}
            </Link>
          </div>
          <p className="mx-small">{sk.method.version(METHODOLOGY_VERSION)}</p>
        </div>
      </section>
    </div>
  )
}
