import { expect, test } from '@playwright/test'
import { serviceClient, signIn } from './helpers'

// OSM surroundings review (/admin/okolie): approved values appear on the
// hotel page as "Vypočítané z mapy". Uses its own fictional hotel.
const NAME = 'Penzión Fiktívne Okolie'
const SLUG = 'penzion-fiktivne-okolie'

async function cleanup() {
  const db = await serviceClient()
  await db.from('hotels').delete().eq('slug', SLUG)
}

test.beforeEach(async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'shared database rows; the admin is a desktop tool')
  await cleanup()
  const db = await serviceClient()
  const { data: region } = await db.from('regions').select('id').order('slug').limit(1).single()
  const { data: hotel, error } = await db
    .from('hotels')
    .insert({ slug: SLUG, name: NAME, property_type: 'penzion', region_id: region!.id, city: 'Fiktívna Ves', lat: 49.1, lng: 19.6, website: 'https://okolie.test', status: 'published', is_demo: false })
    .select('id')
    .single()
  if (error) throw error
  const { data: attrs } = await db.from('attributes').select('id, key').in('key', ['pharmacy_distance_m', 'public_transport'])
  const id = (key: string) => attrs!.find((a) => a.key === key)!.id
  const { error: e } = await db.from('attribute_suggestions').insert([
    { hotel_id: hotel.id, attribute_id: id('pharmacy_distance_m'), origin: 'osm', value: 350, detail: 'Lekáreň U Fiktívneho Gaštana', evidence_quote: '~350 m vzdušnou čiarou – Lekáreň U Fiktívneho Gaštana (OpenStreetMap)', source_url: 'https://www.openstreetmap.org/node/-10' },
    { hotel_id: hotel.id, attribute_id: id('public_transport'), origin: 'osm', value: false, detail: 'najbližšia zastávka Fiktívna, ~2,0 km', evidence_quote: 'zastávka ~2,0 km vzdušnou čiarou (OpenStreetMap)', source_url: 'https://www.openstreetmap.org/node/-11' },
  ])
  if (e) throw e
  info.annotations.push({ type: 'region', description: region!.id })
})

test.afterEach(cleanup)

test('editor approves OSM surroundings for a region', async ({ page }) => {
  const regionId = test.info().annotations.find((a) => a.type === 'region')?.description
  await signIn(page, 'editor@demo.malihostia.test', `/admin/okolie?region=${regionId}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Okolie z mapy' })).toBeVisible()
  const table = page.getByTestId('surroundings')
  const rows = table.getByTestId('surroundings-row').filter({ hasText: NAME })
  await expect(rows).toHaveCount(2)
  await expect(rows.filter({ hasText: 'Lekáreň' })).toContainText('Lekáreň U Fiktívneho Gaštana, 350')

  // Reject the public transport "no", approve the pharmacy distance.
  const approveAll = page.getByRole('button', { name: /^Schváliť \(\d+\)$/ })
  await page.getByLabel('Označiť všetky').uncheck()
  await page.getByLabel(`Označiť Verejná doprava do 10 minút pešo – ${NAME}`).check()
  await page.getByRole('button', { name: 'Zamietnuť (1)' }).click()
  await expect(page.getByText('Zamietnuté: 1.')).toBeVisible()
  await expect(rows).toHaveCount(1)

  await page.getByLabel('Označiť všetky').uncheck()
  await page.getByLabel(`Označiť Lekáreň – ${NAME}`).check()
  await approveAll.click()
  await expect(page.getByText('Schválené: 1. Skóre hotelov je prepočítané.')).toBeVisible({ timeout: 30_000 })
  await expect(rows).toHaveCount(0)

  await page.goto(`/hotel/${SLUG}`)
  await expect(page.getByText('Lekáreň U Fiktívneho Gaštana, 350 m').first()).toBeAttached()
  await expect(page.getByText('Vypočítané z mapy').first()).toBeAttached()
})
