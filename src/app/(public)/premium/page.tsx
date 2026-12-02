import { pageMetadata } from '@/lib/seo/metadata'
import { Suspense } from 'react'
import { sk } from '@/copy/sk'
import { getAttributes } from '@/lib/catalog/queries'
import { PremiumCard, PremiumFinalCta } from '@/components/premium/PremiumCard'
import { PremiumPerks } from '@/components/premium/PremiumPerks'
import { PremiumSheetProvider } from '@/components/premium/PremiumSheetProvider'
import { Icon, type IconName } from '@/components/ui/Icon'

export const revalidate = 3600

export const metadata = pageMetadata('/premium', 'Premium', sk.premiumPage.lead)

function Mark({ value, premium }: { value: boolean | string; premium: boolean }) {
  if (value === true) {
    return (
      <span className={premium ? 'pm-yesv' : 'pm-yes'} role="img" aria-label={sk.premiumPage.yes}>
        <Icon name="check" size={20} />
      </span>
    )
  }
  if (value === false) {
    return (
      <span className="pm-no" aria-label={sk.premiumPage.no}>
        –
      </span>
    )
  }
  return <span style={premium ? { fontWeight: 650 } : undefined}>{value}</span>
}

export default async function PremiumPage() {
  const parameterCount = await getAttributes()
    .then((a) => a.length)
    .catch(() => null)
  const p = sk.premiumPage

  return (
    <Suspense>
      <PremiumSheetProvider>
        <div className="pm-page">
          <section className="pm-hero">
            <div className="pm-hero-copy">
              <p className="mx-eyebrow pm-vres">{sk.paywall.eyebrow}</p>
              <h1 className="mx-display">{p.title}</h1>
              <p className="mx-body">{p.lead}</p>
            </div>
            <PremiumCard />
            <div className="pm-hero-perks">
              <h2 className="mx-h2 desktop:sr-only">{p.perksTitle}</h2>
              <PremiumPerks />
            </div>
          </section>

          <section className="pm-split">
            <div className="pm-sec-head">
              <h2 className="mx-h1">{p.tableTitle}</h2>
              <p className="mx-body">{p.tableLead}</p>
            </div>
            <table className="pm-table">
              <thead>
                <tr>
                  <th scope="col">{p.feature}</th>
                  <th scope="col">{p.free}</th>
                  <th scope="col">{p.premium}</th>
                </tr>
              </thead>
              <tbody>
                {p.rows(parameterCount).map(([feature, free, premium]) => (
                  <tr key={feature}>
                    <td>{feature}</td>
                    <td>
                      <Mark value={free} premium={false} />
                    </td>
                    <td>
                      <Mark value={premium} premium />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="pm-split">
            <div className="pm-sec-head">
              <h2 className="mx-h1">{p.trustTitle}</h2>
            </div>
            <ul className="pm-trust">
              {p.trust.map((t) => (
                <li key={t.title}>
                  <Icon name={t.icon as IconName} size={24} />
                  <div>
                    <b>{t.title}</b>
                    <span>{t.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="pm-split">
            <div className="pm-sec-head">
              <h2 className="mx-h1">{p.faqTitle}</h2>
            </div>
            <div>
              {p.faq.map(([q, a]) => (
                <details key={q} className="pm-faq">
                  <summary>
                    {q}
                    <svg className="mh-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path d="m6 9.5 6 6 6-6" />
                    </svg>
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>

          <PremiumFinalCta />
        </div>
      </PremiumSheetProvider>
    </Suspense>
  )
}
