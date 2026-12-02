import { NextResponse } from 'next/server'
import { isAdminEmail } from '@/lib/auth/admin-emails'
import { serverEnv } from '@/lib/env.server'
import { safeRedirect } from '@/lib/security/safe-redirect'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Magic link / OAuth landing: exchange the code for a session, then send
// first-time users through the family onboarding.
export async function GET(request: Request) {
  const url = new URL(request.url)
  const next = safeRedirect(url.searchParams.get('dalej'), '/')
  const code = url.searchParams.get('code')
  if (!code) return NextResponse.redirect(new URL(`/prihlasenie?chyba=odkaz&dalej=${encodeURIComponent(next)}`, url))

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) {
    if (error) await captureError(error, 'auth-callback')
    return NextResponse.redirect(new URL(`/prihlasenie?chyba=odkaz&dalej=${encodeURIComponent(next)}`, url))
  }

  const { data: profile } = await supabase.from('profiles').select('onboarded_at, role').eq('user_id', data.user.id).maybeSingle()
  let role = profile?.role ?? 'parent'
  if (role !== 'admin' && isAdminEmail(data.user.email, serverEnv().ADMIN_EMAILS)) {
    const { error: roleError } = await createAdminClient().from('profiles').update({ role: 'admin' }).eq('user_id', data.user.id)
    if (roleError) await captureError(roleError, 'auth-callback-admin-role', {}, { userId: data.user.id })
    else role = 'admin'
  }
  // Editors going to the admin do not need the family onboarding first.
  const staffToAdmin = (role === 'editor' || role === 'admin') && next.startsWith('/admin')
  const target = profile?.onboarded_at || staffToAdmin ? next : `/ucet/onboarding?dalej=${encodeURIComponent(next)}`
  return NextResponse.redirect(new URL(target, url))
}
