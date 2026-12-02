import type { ServerEnv } from '@/lib/env'
import { LEGAL_REVIEWED, missingOperatorFields, OPERATOR } from '@/lib/legal/operator'

// Launch checklist (brief §20, phase 10) evaluated against the runtime
// configuration of a deployment. Returns only pass/fail and hints, never
// secret values.

export interface LaunchCheck {
  id: string
  ok: boolean
  hint: string
}

export function configChecks(env: ServerEnv, legal = { operatorMissing: missingOperatorFields(OPERATOR), reviewed: LEGAL_REVIEWED }): LaunchCheck[] {
  const site = env.NEXT_PUBLIC_SITE_URL
  const host = (() => {
    try {
      return new URL(site).hostname
    } catch {
      return ''
    }
  })()
  const c = (id: string, ok: boolean, hint: string): LaunchCheck => ({ id, ok, hint })
  return [
    c('site-url', site.startsWith('https://') && !host.endsWith('.vercel.app') && host !== 'localhost', `NEXT_PUBLIC_SITE_URL must be the https production domain (now ${host || 'invalid'})`),
    c('vercel-env', env.VERCEL_ENV === 'production', 'Run the check against the production deployment'),
    c('supabase', !!env.NEXT_PUBLIC_SUPABASE_URL && !!env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !!env.SUPABASE_SERVICE_ROLE_KEY, 'Supabase URL, anon and service role keys'),
    c('stripe-secret-live', !!env.STRIPE_SECRET_KEY?.startsWith('sk_live_') || !!env.STRIPE_SECRET_KEY?.startsWith('rk_live_'), 'STRIPE_SECRET_KEY must be a live key'),
    c('stripe-publishable-live', !!env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith('pk_live_'), 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY must be a live key'),
    c('stripe-price', !!env.STRIPE_PRICE_PREMIUM_YEARLY?.startsWith('price_'), 'STRIPE_PRICE_PREMIUM_YEARLY from scripts/stripe/setup.ts'),
    c('stripe-webhook', !!env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_'), 'STRIPE_WEBHOOK_SECRET of the live endpoint'),
    c('email', !!env.RESEND_API_KEY && !!env.RESEND_FROM_EMAIL && env.RESEND_FROM_EMAIL.includes(host.replace(/^www\./, '')), 'RESEND_API_KEY + RESEND_FROM_EMAIL on the verified production domain'),
    c('sentry', !!env.SENTRY_DSN && !!env.NEXT_PUBLIC_SENTRY_DSN, 'SENTRY_DSN and NEXT_PUBLIC_SENTRY_DSN'),
    c('cron-secret', (env.CRON_SECRET?.length ?? 0) >= 32, 'CRON_SECRET, at least 32 characters'),
    c('admin-emails', !!env.ADMIN_EMAILS, 'ADMIN_EMAILS with at least one editor'),
    c('ai', !!env.OPENAI_API_KEY && !env.MOCK_AI, 'OPENAI_API_KEY set and MOCK_AI off'),
    c('dev-ui-off', !env.ENABLE_DEV_UI, 'ENABLE_DEV_UI must be off in production'),
    c('analytics', env.NEXT_PUBLIC_ANALYTICS !== 'off' && (env.NEXT_PUBLIC_ANALYTICS !== 'plausible' || !!env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN), 'NEXT_PUBLIC_ANALYTICS=vercel (or plausible + domain)'),
    c('affiliate', !!env.AFFILIATE_BOOKING_AID, 'AFFILIATE_BOOKING_AID (without it booking links go to the hotel page)'),
    c('operator', legal.operatorMissing.length === 0, `Operator details in src/lib/legal/operator.ts (missing: ${legal.operatorMissing.join(', ') || 'none'})`),
    c('legal-review', legal.reviewed, 'Lawyer review of terms + privacy, then LEGAL_REVIEWED = true'),
  ]
}
