import { expect, test } from '@playwright/test'
import { serviceClient, signIn } from './helpers'

// Bulk publishing on /admin/hotely: hotels with complete basics go public,
// the rest stay drafts with the missing basics named. Creates its own
// fictional drafts and removes them afterwards.
const READY = 'Penzión Fiktívny Publikovaný'
const NO_CITY = 'Chata Fiktívna Bez Obce'
const SLUGS = ['penzion-fiktivny-publikovany', 'chata-fiktivna-bez-obce']

async function cleanup() {
  const db = await serviceClient()
  await db.from('hotels').delete().in('slug', SLUGS)
}

test.beforeEach(async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'shared database rows; the admin is a desktop tool')
  await cleanup()
  const db = await serviceClient()
  const { data: region } = await db.from('regions').select('id, slug').order('slug').limit(1).single()
  if (!region) throw new Error('seed has no region')
  const base = { property_type: 'penzion' as const, region_id: region.id, lat: 49.08, lng: 19.61, website: 'https://fiktivny.test', status: 'draft' as const, is_demo: false }
  const { error } = await db.from('hotels').insert([
    { ...base, slug: SLUGS[0], name: READY, city: 'Fiktívna Ves' },
    { ...base, slug: SLUGS[1], name: NO_CITY, city: ' ', property_type: 'chata' as const },
  ])
  if (error) throw error
  test.info().annotations.push({ type: 'region', description: region.slug })
})

test.afterEach(cleanup)

test('editor publishes drafts with complete basics only', async ({ page }) => {
  const regionSlug = test.info().annotations.find((a) => a.type === 'region')?.description
  await signIn(page, 'editor@demo.malihostia.test', '/admin/hotely?q=Fiktívn')
  const table = page.getByTestId('admin-hotels')
  await expect(table.getByRole('link', { name: READY })).toBeVisible()

  await page.getByLabel(`Označiť ${READY}`).check()
  await page.getByLabel(`Označiť ${NO_CITY}`).check()
  await page.getByRole('button', { name: 'Zverejniť (2)' }).click()
  await expect(page.getByText(`Zverejnené: 1. Nezverejnené: 1 – ${NO_CITY} (obec).`)).toBeVisible({ timeout: 20_000 })
  await expect(table.getByRole('row').filter({ hasText: READY })).toContainText('Zverejnený')
  // The blocked hotel stays selected (state and checkbox agree after the form reset).
  await expect(page.getByLabel(`Označiť ${NO_CITY}`)).toBeChecked()
  await expect(page.getByRole('button', { name: 'Zverejniť (1)' })).toBeEnabled()

  const res = await page.goto(`/hotel/${SLUGS[0]}`)
  expect(res?.status()).toBe(200)
  await page.goto(`/region/${regionSlug}`)
  await expect(page.getByText(READY).first()).toBeVisible()
  expect((await page.goto(`/hotel/${SLUGS[1]}`))?.status()).toBe(404)
})
