import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/auth/LoginForm'
import { getUser } from '@/lib/auth/session'
import { safeRedirect } from '@/lib/security/safe-redirect'

export const metadata: Metadata = { title: 'Prihlásenie', robots: { index: false, follow: false } }

export default async function LoginPage({ searchParams }: PageProps<'/prihlasenie'>) {
  const params = await searchParams
  const next = safeRedirect(typeof params.dalej === 'string' ? params.dalej : undefined, '/')
  if (await getUser()) redirect(next)
  return (
    <LoginForm
      next={next}
      googleEnabled={process.env.NEXT_PUBLIC_AUTH_GOOGLE === 'true'}
      linkError={params.chyba === 'odkaz' || params.chyba === 'google'}
    />
  )
}
