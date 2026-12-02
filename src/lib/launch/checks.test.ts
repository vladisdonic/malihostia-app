import { describe, expect, it } from 'vitest'
import { parseServerEnv } from '@/lib/env'
import { configChecks } from './checks'

const ready = parseServerEnv({
  NEXT_PUBLIC_SITE_URL: 'https://malihostia.sk',
  NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
  STRIPE_SECRET_KEY: 'sk_live_x',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_live_x',
  STRIPE_PRICE_PREMIUM_YEARLY: 'price_x',
  STRIPE_WEBHOOK_SECRET: 'whsec_x',
  RESEND_API_KEY: 're_x',
  RESEND_FROM_EMAIL: 'Malí hostia <noreply@malihostia.sk>',
  SENTRY_DSN: 'https://s', NEXT_PUBLIC_SENTRY_DSN: 'https://s',
  CRON_SECRET: 'x'.repeat(40),
  ADMIN_EMAILS: 'a@b.sk',
  OPENAI_API_KEY: 'sk-x',
  NEXT_PUBLIC_ANALYTICS: 'vercel',
  AFFILIATE_BOOKING_AID: '123',
  VERCEL_ENV: 'production',
})
const legalOk = { operatorMissing: [], reviewed: true }

describe('launch config checks', () => {
  it('passes a complete production configuration', () => {
    expect(configChecks(ready, legalOk).filter((c) => !c.ok)).toEqual([])
  })
  it('flags test keys, preview URLs, dev flags and missing legal data', () => {
    const env = parseServerEnv({
      NEXT_PUBLIC_SITE_URL: 'https://malihostia.vercel.app',
      STRIPE_SECRET_KEY: 'sk_test_x',
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_test_x',
      ENABLE_DEV_UI: 'true',
      MOCK_AI: 'true',
      RESEND_FROM_EMAIL: 'x@gmail.com',
    })
    const failed = configChecks(env, { operatorMissing: ['name'], reviewed: false }).filter((c) => !c.ok).map((c) => c.id)
    expect(failed).toEqual(expect.arrayContaining(['site-url', 'stripe-secret-live', 'stripe-publishable-live', 'dev-ui-off', 'ai', 'email', 'analytics', 'operator', 'legal-review']))
  })
  it('never echoes configuration values', () => {
    expect(JSON.stringify(configChecks(ready, legalOk))).not.toMatch(/sk_live_x|whsec_x|re_x/)
  })
})
