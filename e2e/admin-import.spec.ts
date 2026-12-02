import { expect, test } from '@playwright/test'
import { serviceClient, signIn } from './helpers'

// OSM import review queue. Uses the three fictional candidates from the
// local seed (node/-1…-3) and resets them first, so the test can be re-run.
const REFS = ['node/-1', 'node/-2', 'node/-3']

test.beforeEach(async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'shared seed candidates; the admin is a desktop tool')
  const db = await serviceClient()
  const { data } = await db.from('hotel_import_candidates').select('hotel_id').in('source_ref', REFS).not('hotel_id', 'is', null)
  await db
    .from('hotel_import_candidates')
    .update({ status: 'new', hotel_id: null, decided_by: null, decided_at: null })
    .in('source_ref', REFS)
  const hotelIds = (data ?? []).map((r) => r.hotel_id as string)
  if (hotelIds.length) await db.from('hotels').delete().in('id', hotelIds)
})

test('editor creates draft hotels from OSM candidates and rejects one', async ({ page }) => {
  await signIn(page, 'editor@demo.malihostia.test', '/admin/import')
  await expect(page).toHaveURL(/\/admin\/import/)
  await expect(page.getByRole('heading', { level: 1, name: 'Import hotelov' })).toBeVisible()

  // Website filter: the candidate with a website only.
  await page.getByLabel('Web').selectOption({ label: 'S webom' })
  await page.getByPlaceholder('Hľadať názov').fill('Fiktívna')
  await page.getByRole('button', { name: 'Filtrovať' }).click()
  const table = page.getByTestId('import-candidates')
  await expect(table.getByTestId('import-row')).toHaveCount(1)
  await expect(table.getByText('fiktivna-lienka.test')).toBeVisible()

  await page.goto('/admin/import')
  await page.getByLabel('Označiť Penzión Fiktívna Lienka').check()
  await page.getByLabel('Označiť Chata Vymyslený Kamzík').check()
  await page.getByRole('button', { name: 'Založiť ako koncept (2)' }).click()
  await expect(page.getByText('Založené koncepty: 2.')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Označiť Penzión Fiktívna Lienka')).toHaveCount(0)

  await page.getByLabel('Označiť Hotel Neexistujúci Sokol').check()
  await page.getByRole('button', { name: 'Zamietnuť (1)' }).click()
  await expect(page.getByText('Zamietnuté: 1.')).toBeVisible()

  // The drafts exist in the hotel admin, not on the public site.
  await page.goto('/admin/hotely?q=Fiktívna')
  const hotels = page.getByTestId('admin-hotels')
  await expect(hotels.getByRole('link', { name: 'Penzión Fiktívna Lienka' })).toBeVisible()
  await expect(hotels.getByText('Koncept')).toBeVisible()
  const res = await page.goto('/hotel/penzion-fiktivna-lienka')
  expect(res?.status()).toBe(404)

  await page.goto('/admin/import?stav=created')
  await expect(page.getByTestId('import-candidates').getByText('Otvoriť hotel').first()).toBeVisible()

  // A stale page past the end is empty and leads back to the last page.
  await page.goto('/admin/import?stav=created&strana=999')
  await expect(page.getByText(/^Strana 999 z 1 · spolu \d+$/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Predchádzajúca' })).toHaveAttribute('href', '/admin/import?stav=created&strana=1')
})
