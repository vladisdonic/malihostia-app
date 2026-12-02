import type { Metadata } from 'next'
import { Onboarding } from '@/components/auth/Onboarding'
import { getViewer, requireUser } from '@/lib/auth/session'
import { safeRedirect } from '@/lib/security/safe-redirect'

export const metadata: Metadata = { title: 'Vaša rodina', robots: { index: false, follow: false } }

export default async function OnboardingPage({ searchParams }: PageProps<'/ucet/onboarding'>) {
  await requireUser('/ucet/onboarding')
  const viewer = await getViewer()
  const params = await searchParams
  const next = safeRedirect(typeof params.dalej === 'string' ? params.dalej : undefined, '/')
  return (
    <Onboarding
      initialKids={(viewer?.children ?? []).map((c) => ({ y: c.birthYear, m: c.birthMonth }))}
      initialCity={viewer?.homeCity ?? null}
      next={next}
    />
  )
}
