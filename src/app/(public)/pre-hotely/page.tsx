import { pageMetadata } from '@/lib/seo/metadata'
import { sk } from '@/copy/sk'
import { ButtonLink } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'

export const metadata = pageMetadata('/pre-hotely', sk.forHotels.title, sk.forHotels.description)

const CLAIM = '/hotelier/prevziat'

// Illustration only (labelled "Ukážka"): the real numbers are in the dashboard.
const PREVIEW = [1240, 86, 41]
const PREVIEW_GAPS = [
  { label: 'Detské menu', band: '3-6' as const },
  { label: 'Zatemnenie okien', band: '0-2' as const },
]

const BENEFIT_ICONS = [
  <path key="a" d="M17.4 11a6.4 6.4 0 1 1-12.8 0a6.4 6.4 0 0 1 12.8 0M15.8 15.8l4.4 4.4" />,
  <path key="b" d="M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M6 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />,
  <path key="c" d="M4 20h4L19 9l-4-4L4 16Z" />,
]

export default function ForHotelsPage() {
  const t = sk.forHotels
  return (
    <div className="hx-landing mx-wrap">
      <section className="hx-hero">
        <div className="hx-hero-copy">
          <p className="mx-eyebrow">{t.eyebrow}</p>
          <h1 className="mx-display">{t.headline}</h1>
          <p className="mx-body">{t.lead}</p>
          <div className="hx-ctas">
            <ButtonLink variant="primary" href={CLAIM}>
              {t.claim}
            </ButtonLink>
          </div>
        </div>
        <div className="hx-prev" aria-label={t.preview}>
          <p className="mx-eyebrow">{t.previewEyebrow}</p>
          <div className="hx-prev-stats">
            {PREVIEW.map((n, i) => (
              <div key={t.previewStats[i]}>
                <b className="mx-num">{n.toLocaleString('sk-SK')}</b>
                <span>{t.previewStats[i]}</span>
              </div>
            ))}
          </div>
          {PREVIEW_GAPS.map((g, i) => (
            <div key={g.label} className={i ? 'hx-gapmini is-muted' : 'hx-gapmini'}>
              <Icon name="plus" size={20} />
              {t.previewGap(g.label)}
              <b className={`mh-band-${sk.ageBands[g.band].token}`}>{sk.ageBands[g.band].label}</b>
            </div>
          ))}
          <span className="hx-note" aria-hidden="true">
            {t.previewNote}
          </span>
        </div>
      </section>

      <section className="hx-honest">
        <p className="hx-big">{t.honestBig}</p>
        <div className="hx-stack">
          <p className="mx-body hx-ink">{t.honest1}</p>
          <p className="mx-body">{t.honest2}</p>
        </div>
      </section>

      <section className="hx-split">
        <h2 className="mx-h1">{t.benefitsTitle}</h2>
        <ul className="hx-list">
          {t.benefits.map((b, i) => (
            <li key={b.title}>
              <span className="mh-cat-icon">
                <svg className="mh-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  {BENEFIT_ICONS[i]}
                </svg>
              </span>
              <div>
                <b>{b.title}</b>
                <span>{b.body}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="hx-stack hx-howto">
        <h2 className="mx-h1">{t.stepsTitle}</h2>
        <ol className="hx-steps3">
          {t.steps.map((s, i) => (
            <li key={s.title}>
              <span className="n" aria-hidden="true">
                {i + 1}
              </span>
              <b className="mx-h3">{s.title}</b>
              <span className="mx-small">{s.body}</span>
            </li>
          ))}
        </ol>
        <ButtonLink variant="primary" href={CLAIM} className="w-fit">
          {t.claim}
        </ButtonLink>
      </section>
    </div>
  )
}
