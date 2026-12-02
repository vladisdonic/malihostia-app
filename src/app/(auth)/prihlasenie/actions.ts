'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { publicEnv } from '@/lib/env'
import { safeRedirect } from '@/lib/security/safe-redirect'
import { captureError } from '@/lib/sentry/capture-error'
import { createClient } from '@/lib/supabase/server'

const emailSchema = z.object({
  email: z.email().max(254),
  next: z.string().max(500).optional(),
})

export type LoginState = { status: 'idle' } | { status: 'sent'; email: string } | { status: 'error'; message: string }

async function callbackUrl(next: string): Promise<string> {
  // Prefer the configured site URL; fall back to the request origin locally.
  const h = await headers()
  const origin = publicEnv.NEXT_PUBLIC_SITE_URL || `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`
  return `${origin}/auth/callback?dalej=${encodeURIComponent(next)}`
}

export async function sendMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse({ email: String(form.get('email') ?? '').trim(), next: form.get('next') ?? undefined })
  if (!parsed.success) return { status: 'error', message: sk.auth.invalidEmail }
  const next = safeRedirect(parsed.data.next, '/')

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: await callbackUrl(next), shouldCreateUser: true },
  })
  if (error) {
    if (error.status === 429) return { status: 'error', message: sk.auth.tooMany }
    await captureError(error, 'auth-magic-link', { status: error.status })
    return { status: 'error', message: sk.auth.sendFailed }
  }
  return { status: 'sent', email: parsed.data.email }
}

export async function signInWithGoogle(form: FormData): Promise<void> {
  const next = safeRedirect(String(form.get('next') ?? ''), '/')
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: await callbackUrl(next) },
  })
  if (error || !data.url) {
    if (error) await captureError(error, 'auth-google')
    redirect(`/prihlasenie?chyba=google&dalej=${encodeURIComponent(next)}`)
  }
  redirect(data.url)
}

export async function signOut(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
