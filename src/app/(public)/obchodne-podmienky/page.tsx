import type { Metadata } from 'next'
import { legal } from '@/copy/legal'
import { TERMS_VERSION } from '@/lib/billing/consent'
import { LegalPage } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: legal.terms.title,
  description: legal.terms.description,
  alternates: { canonical: '/obchodne-podmienky' },
}

export default function TermsPage() {
  return <LegalPage title={legal.terms.title} version={TERMS_VERSION} sections={legal.terms.sections} />
}
