// Idempotent Stripe setup for Malí hostia (brief §11), sandbox or live:
// product + yearly price (lookup key premium_yearly), SK VAT registration,
// webhook endpoint, customer portal. Dry run by default; --apply creates
// what is missing. Nothing is ever deleted or changed on existing prices.
//
//   npx tsx scripts/stripe/setup.ts --env-file .env.stripe-live.local --site https://malihostia.sk [--apply]
//
// The env file holds STRIPE_SECRET_KEY only (gitignored *.local). The webhook
// signing secret is printed once, when the endpoint is created.

import Stripe from 'stripe'
import { HANDLED_EVENTS } from '../../src/lib/billing/webhook'

const LOOKUP_KEY = 'premium_yearly'
const PRICE_CENTS = 1490

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? undefined : process.argv[i + 1]
}

const envFile = arg('env-file')
if (envFile) process.loadEnvFile(envFile)
const apply = process.argv.includes('--apply')
const site = arg('site')
const key = process.env.STRIPE_SECRET_KEY

if (!key || !/^(sk|rk)_(test|live)_/.test(key)) throw new Error('STRIPE_SECRET_KEY (sk_test_… or sk_live_…) is required, e.g. via --env-file')
if (!site || !/^https:\/\/[^/]+$/.test(site)) throw new Error('--site https://<domain> is required (no trailing slash)')
const live = key.includes('_live_')
const stripe = new Stripe(key, { appInfo: { name: 'malihostia-setup' } })

const todo: string[] = []
const env: Record<string, string> = {}
const say = (ok: boolean, text: string) => console.log(`${ok ? '✓' : '·'} ${text}`)

async function account() {
  const a = await stripe.accounts.retrieveCurrent()
  say(true, `${live ? 'LIVE' : 'sandbox'} account ${a.id} (${a.settings?.dashboard.display_name ?? a.business_profile?.name ?? 'no name'}, ${a.country}, ${a.default_currency})`)
  if (live && !a.charges_enabled) todo.push('Activate the live account in the Stripe Dashboard (charges are not enabled yet).')
}

async function price() {
  const found = await stripe.prices.list({ lookup_keys: [LOOKUP_KEY], active: true, expand: ['data.product'] })
  const existing = found.data[0]
  if (existing) {
    const ok = existing.unit_amount === PRICE_CENTS && existing.currency === 'eur' && existing.recurring?.interval === 'year' && existing.tax_behavior === 'inclusive'
    say(ok, `price ${existing.id} ${existing.unit_amount} ${existing.currency}/${existing.recurring?.interval}, tax ${existing.tax_behavior}`)
    if (!ok) todo.push(`Price ${existing.id} does not match 14,90 € / year tax inclusive – check it in the Dashboard.`)
    env.STRIPE_PRICE_PREMIUM_YEARLY = existing.id
    return
  }
  if (!apply) return todo.push('Create product "Malí hostia Premium" + price 14,90 €/year (run with --apply).')
  const product = await stripe.products.create({
    name: 'Malí hostia Premium',
    description: 'Ročné predplatné: všetky parametre hotelov, porovnanie, kalkulačka a rozšírené filtre.',
    tax_code: 'txcd_10000000', // General – Electronically Supplied Services
    metadata: { app: 'malihostia' },
  })
  const created = await stripe.prices.create({
    product: product.id,
    currency: 'eur',
    unit_amount: PRICE_CENTS,
    recurring: { interval: 'year' },
    tax_behavior: 'inclusive',
    lookup_key: LOOKUP_KEY,
  })
  say(true, `created product ${product.id} + price ${created.id}`)
  env.STRIPE_PRICE_PREMIUM_YEARLY = created.id
}

async function tax() {
  const settings = await stripe.tax.settings.retrieve()
  say(settings.status === 'active', `Stripe Tax settings: ${settings.status}`)
  if (settings.status !== 'active') todo.push('Stripe Tax: fill in the head office address and default tax code in Dashboard → Tax → Settings.')
  const regs = await stripe.tax.registrations.list({ status: 'active' })
  const sk = regs.data.find((r) => r.country === 'SK')
  if (sk) return say(true, `SK VAT registration ${sk.id}`)
  if (!apply) return todo.push('Add the SK VAT registration (run with --apply).')
  const created = await stripe.tax.registrations.create({
    country: 'SK',
    country_options: { sk: { type: 'standard', standard: { place_of_supply_scheme: 'standard' } } },
    active_from: 'now',
  })
  say(true, `created SK VAT registration ${created.id}`)
}

async function webhook() {
  const url = `${site}/api/webhooks/stripe`
  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 })
  const existing = endpoints.data.find((e) => e.url === url)
  const wanted = [...HANDLED_EVENTS].sort()
  if (existing) {
    const same = JSON.stringify([...existing.enabled_events].sort()) === JSON.stringify(wanted)
    say(same && existing.status === 'enabled', `webhook ${existing.id} → ${url} (${existing.status})`)
    if (!same && apply) {
      await stripe.webhookEndpoints.update(existing.id, { enabled_events: wanted as Stripe.WebhookEndpointUpdateParams.EnabledEvent[] })
      say(true, 'webhook events updated')
    } else if (!same) todo.push('Webhook events differ from HANDLED_EVENTS (run with --apply).')
    todo.push('STRIPE_WEBHOOK_SECRET: use the signing secret of this endpoint (Dashboard → Webhooks → Reveal).')
    return
  }
  if (!apply) return todo.push(`Create webhook endpoint ${url} (run with --apply).`)
  const created = await stripe.webhookEndpoints.create({
    url,
    enabled_events: wanted as Stripe.WebhookEndpointCreateParams.EnabledEvent[],
    description: 'Malí hostia Premium',
  })
  say(true, `created webhook ${created.id} → ${url}`)
  if (created.secret) env.STRIPE_WEBHOOK_SECRET = created.secret
}

async function portal() {
  const configs = await stripe.billingPortal.configurations.list({ is_default: true, limit: 1 })
  if (configs.data[0]) return say(true, `customer portal ${configs.data[0].id}`)
  if (!apply) return todo.push('Create the customer portal configuration (run with --apply).')
  const created = await stripe.billingPortal.configurations.create({
    business_profile: { headline: 'Malí hostia Premium', privacy_policy_url: `${site}/ochrana-sukromia`, terms_of_service_url: `${site}/obchodne-podmienky` },
    default_return_url: `${site}/ucet`,
    features: {
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ['email', 'address', 'tax_id'] },
    },
  })
  say(true, `created customer portal ${created.id}`)
}

async function main() {
  await account()
  await price()
  await tax()
  await webhook()
  await portal()
  report()
}

function report() {
  console.log(`\n${apply ? 'Applied.' : 'Dry run – nothing was created.'}`)
if (Object.keys(env).length) {
  console.log(`\nSet on Vercel (${live ? 'Production' : 'Preview'}):`)
  for (const [k, v] of Object.entries(env)) console.log(`  ${k}=${v}`)
  console.log(`  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${live ? 'pk_live_…' : 'pk_test_…'} (Dashboard → Developers → API keys)`)
}
if (todo.length) {
  console.log('\nStill to do:')
  for (const t of todo) console.log(`  - ${t}`)
}
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
