import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

// Per-request auth helpers for dynamic (signed-in) pages. Public ISR pages
// never call these; they learn about the viewer through /api/me instead.

export const getUser = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  return data.user ?? null
})

export async function requireUser(next: string) {
  const user = await getUser()
  if (!user) redirect(`/prihlasenie?dalej=${encodeURIComponent(next)}`)
  return user
}

export interface FamilyChild {
  id: string
  birthYear: number
  birthMonth: number
}

export interface Viewer {
  id: string
  email: string | null
  displayName: string | null
  homeCity: string | null
  role: 'parent' | 'hotelier' | 'editor' | 'admin'
  onboarded: boolean
  premium: boolean
  /** End of the current paid period or grant, whichever is later. */
  premiumUntil: string | null
  /** 'subscription' renews through Stripe; 'grant' (review reward) does not. */
  premiumSource: 'subscription' | 'grant' | null
  /** The subscription is cancelled and ends at premiumUntil. */
  cancelScheduled: boolean
  /** Has ever subscribed (portal still shows invoices after the end). */
  hasBillingHistory: boolean
  children: FamilyChild[]
}

/** The signed-in user with profile, children and Premium state (RLS-scoped). */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const user = await getUser()
  if (!user) return null
  const supabase = await createClient()
  const nowIso = new Date().toISOString()
  const [profile, children, premium, subscription, grant, history] = await Promise.all([
    supabase.from('profiles').select('display_name, home_city, role, onboarded_at').eq('user_id', user.id).maybeSingle(),
    supabase.from('children').select('id, birth_year, birth_month').order('birth_year', { ascending: false }),
    supabase.rpc('has_premium'),
    supabase
      .from('subscriptions')
      .select('current_period_end, status, cancel_at_period_end')
      .in('status', ['active', 'trialing'])
      .gt('current_period_end', nowIso)
      .order('current_period_end', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('premium_grants')
      .select('valid_until')
      .lte('valid_from', nowIso)
      .gt('valid_until', nowIso)
      .order('valid_until', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }),
  ])
  const subEnd = subscription.data?.current_period_end ?? null
  const grantEnd = grant.data?.valid_until ?? null
  const source = subEnd && (!grantEnd || Date.parse(subEnd) >= Date.parse(grantEnd)) ? 'subscription' : grantEnd ? 'grant' : null
  return {
    id: user.id,
    email: user.email ?? null,
    displayName: profile.data?.display_name ?? null,
    homeCity: profile.data?.home_city ?? null,
    role: profile.data?.role ?? 'parent',
    onboarded: !!profile.data?.onboarded_at,
    premium: premium.data === true,
    premiumUntil: source === 'subscription' ? subEnd : grantEnd,
    premiumSource: premium.data === true ? source : null,
    cancelScheduled: source === 'subscription' && subscription.data?.cancel_at_period_end === true,
    hasBillingHistory: (history.count ?? 0) > 0,
    children: (children.data ?? []).map((c) => ({ id: c.id, birthYear: c.birth_year, birthMonth: c.birth_month })),
  }
})
