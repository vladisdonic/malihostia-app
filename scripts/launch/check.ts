// Launch checklist (brief §20, phase 10) against a live deployment:
// public pages, SEO files, security headers, the Stripe webhook route and
// the deployment's own configuration report (/api/launch).
//
//   npm run launch:check -- --url https://malihostia.sk --env-file .env.launch.local
//
// The env file needs CRON_SECRET of that deployment (never committed).

type Result = { id: string; ok: boolean; hint: string }

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? undefined : process.argv[i + 1]
}

const envFile = arg('env-file')
if (envFile) process.loadEnvFile(envFile)
const base = (arg('url') ?? '').replace(/\/$/, '')
const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)
if (!/^https:\/\//.test(base) && !local) throw new Error('--url https://<production domain> is required')

const results: Result[] = []
const check = (id: string, ok: boolean, hint: string) => results.push({ id, ok, hint })

async function get(path: string, init?: RequestInit) {
  return fetch(`${base}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(15_000), ...init })
}

async function pages() {
  for (const path of ['/', '/hladat', '/metodika', '/premium', '/pre-hotely', '/obchodne-podmienky', '/ochrana-sukromia', '/kontakt', '/llms.txt', '/sitemap.xml']) {
    const res = await get(path)
    // Sitemaps and llms.txt are served noindex on purpose (files, not pages).
    const noindex = !/\.(xml|txt)$/.test(path) && (res.headers.get('x-robots-tag') ?? '').includes('noindex')
    check(`page ${path}`, res.status === 200 && !noindex, `expected 200 without noindex, got ${res.status}${noindex ? ' + noindex' : ''}`)
  }
  const home = await (await get('/')).text()
  check('home indexable', !/<meta name="robots" content="[^"]*noindex/.test(home), 'home page must not carry a noindex meta tag')
}

async function robots() {
  const txt = await (await get('/robots.txt')).text()
  check('robots.txt', /Allow: \//.test(txt) && /Sitemap: https:\/\//.test(txt) && !/Disallow: \/\s*$/m.test(txt), 'robots.txt must allow crawling and point to the sitemap')
}

async function headers() {
  const res = await get('/')
  for (const h of ['strict-transport-security', 'x-content-type-options', 'referrer-policy', 'x-frame-options', 'permissions-policy']) {
    check(`header ${h}`, res.headers.has(h), `${h} missing (next.config.ts headers)`)
  }
  check('no x-powered-by', !res.headers.has('x-powered-by'), 'poweredByHeader: false')
  if (local) return
  const http = await fetch(base.replace('https://', 'http://'), { redirect: 'manual', signal: AbortSignal.timeout(15_000) }).catch(() => null)
  check('http → https', !!http && [301, 302, 307, 308].includes(http.status) && (http.headers.get('location') ?? '').startsWith('https://'), 'plain http must redirect to https')
}

async function webhook() {
  const res = await get('/api/webhooks/stripe', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } })
  check('stripe webhook route', res.status === 400, `unsigned POST must be rejected with 400, got ${res.status}`)
}

async function config() {
  const secret = process.env.CRON_SECRET
  if (!secret) return check('deployment config', false, 'CRON_SECRET missing in --env-file, cannot read /api/launch')
  const res = await get('/api/launch', { headers: { authorization: `Bearer ${secret}` } })
  if (!res.ok) return check('deployment config', false, `/api/launch answered ${res.status}`)
  const body = (await res.json()) as { checks: Result[] }
  for (const c of body.checks) check(c.id, c.ok, c.hint)
}

async function main() {
  await pages()
  await robots()
  await headers()
  await webhook()
  await config()
  for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.id}${r.ok ? '' : ` – ${r.hint}`}`)
  const failed = results.filter((r) => !r.ok).length
  console.log(`\n${results.length - failed}/${results.length} passed.`)
  console.log('Manual: PageSpeed Insights (mobile) on / and a hotel detail ≥ 90, Rich Results Test, keyboard + screen reader pass, real purchase + refund.')
  if (failed) process.exit(1)
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
