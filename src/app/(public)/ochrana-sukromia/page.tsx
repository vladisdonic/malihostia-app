import type { Metadata } from 'next'
import { legal } from '@/copy/legal'
import { TERMS_VERSION } from '@/lib/billing/consent'
import { LegalPage } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: legal.privacy.title,
  description: legal.privacy.description,
  alternates: { canonical: '/ochrana-sukromia' },
}

export default function PrivacyPage() {
  return <LegalPage title={legal.privacy.title} lead={legal.privacy.lead} version={TERMS_VERSION} sections={legal.privacy.sections} />
}
