import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { createHash, randomBytes } from 'node:crypto'
import { serviceClient, signIn } from './helpers'

// Launch a11y audit (brief §16: WCAG 2.2 AA). axe catches the machine-
// checkable part; keyboard and screen-reader passes are manual (docs/LAUNCH.md).

const PUBLIC_PAGES = [
  '/',
  '/hladat?region=liptov',
  '/hotel/hotel-zajaci-skok',
  '/region/liptov',
  '/region/liptov/s-babatkom',
  '/kolekcie/aquapark-v-hoteli',
  '/metodika',
  '/premium',
  '/pre-hotely',
  '/prihlasenie',
  '/obchodne-podmienky',
  '/ochrana-sukromia',
  '/kontakt',
]

async function audit(page: Page, url: string) {
  await page.goto(url)
  await page.waitForLoadState('networkidle')
  // Entrance animations end at full opacity; audit the settled page.
  await page.waitForTimeout(1200)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  const report = blocking.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join('\n  ')}`)
  expect(report, `${url}\n${report.join('\n')}`).toEqual([])
}

for (const url of PUBLIC_PAGES) {
  test(`a11y ${url}`, async ({ page }) => {
    await audit(page, url)
  })
}

test('a11y signed-in pages', async ({ page }) => {
  test.setTimeout(90_000)
  await signIn(page, 'premium@demo.malihostia.test', '/ucet')
  for (const url of ['/ucet', '/ucet/zoznamy', '/porovnanie?h=hotel-zajaci-skok,chata-medvedie-labky']) await audit(page, url)
})

test('a11y hotelier dashboard', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'shared demo account')
  test.setTimeout(90_000)
  await signIn(page, 'hotelier@demo.malihostia.test', '/hotelier')
  await page.waitForURL(/\/hotelier\/[0-9a-f-]{36}/)
  await audit(page, page.url())
})

test('a11y hotel questionnaire', async ({ page }, info) => {
  // Its own questionnaire per project for a demo hotel; removed afterwards.
  const db = await serviceClient()
  const token = randomBytes(32).toString('base64url')
  const { data: hotel } = await db.from('hotels').select('id').eq('slug', 'hotel-zajaci-skok').single()
  const { data: attrs } = await db.from('attributes').select('id').in('key', ['elevator', 'kids_pool_temp', 'night_quiet']).limit(3)
  const { data: q, error } = await db
    .from('hotel_questionnaires')
    .insert({ hotel_id: hotel!.id, token_hash: createHash('sha256').update(token).digest('hex'), email: `a11y.${info.project.name}@fiktivny.test`, attribute_ids: attrs!.map((a) => a.id) })
    .select('id')
    .single()
  if (error) throw error
  try {
    await audit(page, `/dotaznik/${token}`)
    await audit(page, `/dotaznik/${token}/odhlasit`)
  } finally {
    await db.from('hotel_questionnaires').delete().eq('id', q.id)
  }
})
