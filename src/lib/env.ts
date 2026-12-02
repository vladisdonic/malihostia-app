import * as z from 'zod'

// Empty strings from `.env` files are treated as "not set".
const optional = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional()

const boolFlag = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1')

// Values safe to expose to the browser. Must be referenced as literal
// `process.env.NEXT_PUBLIC_*` so Next.js can inline them at build time.
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3100'),
  NEXT_PUBLIC_SUPABASE_URL: optional.pipe(z.url().optional()),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optional,
  NEXT_PUBLIC_MAPTILER_KEY: optional,
  NEXT_PUBLIC_SENTRY_DSN: optional,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optional,
  /** Cookieless analytics (brief §17): 'vercel' (Web Analytics), 'plausible' or off. */
  NEXT_PUBLIC_ANALYTICS: z.enum(['vercel', 'plausible', 'off', '']).optional().transform((v) => (v === '' || v === undefined ? 'off' : v)),
  /** Site domain registered in Plausible (when NEXT_PUBLIC_ANALYTICS=plausible). */
  NEXT_PUBLIC_PLAUSIBLE_DOMAIN: optional,
})

export const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: optional,
  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,
  STRIPE_PRICE_PREMIUM_YEARLY: optional,
  RESEND_API_KEY: optional,
  RESEND_FROM_EMAIL: optional,
  /** Local only: deliver e-mails to Mailpit's HTTP API when Resend is not configured. */
  MAILPIT_URL: optional.pipe(z.url().optional()),
  OPENAI_API_KEY: optional,
  /** Model for admin AI extraction; chosen by the bake-off (scripts/eval/extraction-bakeoff.ts). */
  EXTRACTION_MODEL: z.string().trim().min(1).default('gpt-6-sol'),
  ANTHROPIC_API_KEY: optional,
  MOCK_AI: boolFlag,
  AFFILIATE_BOOKING_AID: optional,
  SENTRY_DSN: optional,
  CRON_SECRET: optional,
  ADMIN_EMAILS: optional,
  ENABLE_DEV_UI: boolFlag,
  /** Paid B2B features for hotels (brief §13: not in the MVP, flag only). */
  B2B_PAID_FEATURES: boolFlag,
  VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
})

export type PublicEnv = z.infer<typeof publicEnvSchema>
export type ServerEnv = z.infer<typeof serverEnvSchema>

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  return publicEnvSchema.parse(source)
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  return serverEnvSchema.parse(source)
}

export const publicEnv: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_MAPTILER_KEY: process.env.NEXT_PUBLIC_MAPTILER_KEY,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_ANALYTICS: process.env.NEXT_PUBLIC_ANALYTICS,
  NEXT_PUBLIC_PLAUSIBLE_DOMAIN: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN,
})

/** Throws a descriptive error when a key needed by a feature is missing. */
export function requireValue<T>(value: T | undefined, name: string): T {
  if (value === undefined || value === null || value === '') {
    throw new Error(`Missing required environment variable ${name}`)
  }
  return value
}
