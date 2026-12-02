import { sk } from '@/copy/sk'
import type { Faq } from '@/lib/seo/content-schema'
import { faqJsonLd } from '@/lib/seo/jsonld'
import { JsonLd } from './JsonLd'

export function LandingFaq({ faq }: { faq: Faq }) {
  return <section className="lp-sec" aria-labelledby="landing-faq">
    <h2 className="mx-h2" id="landing-faq">{sk.seo.faqTitle}</h2>
    <dl className="flex flex-col gap-6">{faq.map((f) => <div key={f.question}>
      <dt className="mx-h3">{f.question}</dt><dd className="mx-body mt-2 whitespace-pre-line">{f.answer}</dd>
    </div>)}</dl>
    <JsonLd data={faqJsonLd(faq)} />
  </section>
}
