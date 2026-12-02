import type { Metadata } from 'next'
import Link from 'next/link'
import { legal } from '@/copy/legal'
import { LEGAL_REVIEWED, OPERATOR } from '@/lib/legal/operator'
import { OperatorDetails } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: legal.contact.title,
  description: legal.contact.description,
  alternates: { canonical: '/kontakt' },
}

const LINKS = ['#', '/obchodne-podmienky', '/pre-hotely', '/ochrana-sukromia']

export default function ContactPage() {
  const c = legal.contact
  return (
    <article className="ls lg">
      <h1 className="mx-display mt-7">{c.title}</h1>
      <p className="mx-body lg-lead">{c.lead}</p>
      <a className="mh-btn mh-btn-primary w-fit no-underline" href={`mailto:${OPERATOR.email}`}>
        {OPERATOR.email}
      </a>
      <ul className="lg-topics">
        {c.topics.map((t, i) => (
          <li key={t.title}>
            <b>{LINKS[i] === '#' ? t.title : <Link href={LINKS[i]}>{t.title}</Link>}</b>
            <span>{t.body}</span>
          </li>
        ))}
      </ul>
      <section className="lg-sec">
        <h2 className="mx-h3">{c.operatorTitle}</h2>
        {!LEGAL_REVIEWED && !OPERATOR.name ? <p className="mx-warn">{legal.draft}</p> : null}
        <OperatorDetails />
      </section>
    </article>
  )
}
