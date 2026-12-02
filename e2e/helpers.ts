import { expect, type Page } from '@playwright/test'

const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:55324'

/** First link matching `pattern` in the latest e-mail to `email` sent after `since` (Mailpit). */
export async function linkFromMail(email: string, pattern: RegExp, since: number): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=1`)
    const data = (await res.json()) as { messages: { ID: string; Created: string }[] }
    const msg = data.messages[0]
    if (msg && Date.parse(msg.Created) >= since - 1000) {
      const full = (await (await fetch(`${MAILPIT}/api/v1/message/${msg.ID}`)).json()) as { HTML: string }
      const link = new RegExp(`href="([^"]*${pattern.source}[^"]*)"`).exec(full.HTML)?.[1]
      if (link) return link.replace(/&amp;/g, '&')
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`No link ${pattern} for ${email}`)
}

/** Latest magic link sent to `email` (local Supabase → Mailpit). */
function magicLinkFor(email: string, since: number): Promise<string> {
  return linkFromMail(email, /\/auth\/v1\/verify/, since)
}

export async function signIn(page: Page, email: string, next = '/ucet') {
  await page.goto(`/prihlasenie?dalej=${encodeURIComponent(next)}`)
  const since = Date.now()
  await page.getByPlaceholder('vas@email.sk').fill(email)
  await page.getByRole('button', { name: 'Poslať prihlasovací odkaz' }).click()
  await expect(page.getByRole('heading', { name: 'Skontrolujte si e-mail' })).toBeVisible()
  await page.goto(await magicLinkFor(email, since))
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@demo.malihostia.test`
}

/** Service-role client for test setup (keys from .env.local, local Supabase only). */
export async function serviceClient() {
  const nextEnv = await import('@next/env')
  // CommonJS module: the named export sits on `default` under ESM interop.
  const load = nextEnv.loadEnvConfig ?? (nextEnv as unknown as { default: typeof nextEnv }).default.loadEnvConfig
  load(process.cwd())
  const { createClient } = await import('@supabase/supabase-js')
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env missing for E2E setup')
  if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error('E2E setup refuses to touch a non-local Supabase')
  return createClient(url, key, { auth: { persistSession: false } })
}
