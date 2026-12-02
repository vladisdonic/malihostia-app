import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { expect, test } from '@playwright/test'
import { serviceClient, signIn, uniqueEmail } from './helpers'

test.describe.configure({ mode: 'serial' })
let slug = ''
let region = ''
let hotelId = ''
let regionId = ''
let draftId = ''
let editorId = ''
let email = ''
const secret = 'PREMIUM_SEO_SENTINEL'
const intro = 'Redakčný úvod pre rodiny: porovnajte dostupné údaje a ich stav overenia.'

// Local-only fixtures. A synthetic non-demo row exercises production indexing
// rules; it is deleted afterwards and never reaches cloud data.
test.beforeAll(async ({}, info) => {
  const db = await serviceClient()
  slug = `seo-test-${info.project.name}-${Date.now()}`
  region = slug
  const { data: r, error: re } = await db.from('regions').insert({ slug: region, name: 'SEO test región', kind: 'turisticka_oblast' }).select('id').single()
  if (re) throw re
  regionId = r!.id
  const { data: h, error: he } = await db.from('hotels').insert({ slug, name: 'SEO test hotel', region_id: regionId, city: 'Test', status: 'published', is_demo: false, short_description: 'Testovací hotel výhradne v lokálnom automatizovanom teste.', property_type: 'hotel', stars: 3, lat: 49, lng: 19, address: 'Test 1', price_from_eur: 99 }).select('id').single()
  if (he) throw he
  hotelId = h!.id
  const { data: draft, error: de } = await db.from('hotels').insert({ slug: `${slug}-draft`, name: 'SEO nezverejnený hotel', region_id: regionId, city: 'Test', status: 'draft', is_demo: false }).select('id').single()
  if (de) throw de
  draftId = draft!.id
  const photoPath = `${hotelId}/seo-test.png`
  const photo = await sharp({ create: { width: 600, height: 600, channels: 3, background: { r: 31, g: 92, b: 74 } } }).png().toBuffer()
  const { error: uploadError } = await db.storage.from('hotel-photos').upload(photoPath, photo, { contentType: 'image/png' })
  if (uploadError) throw uploadError
  await db.from('hotels').update({ photos: [{ path: photoPath, alt: 'Testovací obrázok', credit: 'Automatizovaný test', source: 'own' }] }).eq('id', hotelId)
  const { data: attrs } = await db.from('attributes').select('id, key, is_premium').in('key', ['pool', 'pool_fenced'])
  const { error: ae } = await db.from('hotel_attributes').insert(attrs!.map((a) => ({ hotel_id: hotelId, attribute_id: a.id, value: true, detail: a.is_premium ? secret : 'Verejný bazén', source: 'editor', verification: 'verified', verified_at: '2026-09-28T10:00:00Z' })))
  if (ae) throw ae
  expect(attrs!.filter((a) => a.is_premium)).toHaveLength(1)
  email = uniqueEmail(`seo-editor-${info.project.name}`)
  const { data: user, error: ue } = await db.auth.admin.createUser({ email, email_confirm: true })
  if (ue) throw ue
  editorId = user.user!.id
  const { error: pe } = await db.from('profiles').update({ role: 'editor', onboarded_at: new Date().toISOString() }).eq('user_id', editorId)
  if (pe) throw pe
})
test.afterAll(async () => {
  const db = await serviceClient()
  await db.from('landing_content').delete().like('path', `/region/${region}%`)
  if (hotelId) await db.storage.from('hotel-photos').remove([`${hotelId}/seo-test.png`])
  await db.from('hotels').delete().in('id', [hotelId, draftId].filter(Boolean))
  await db.from('regions').delete().eq('id', regionId)
  if (editorId) await db.auth.admin.deleteUser(editorId)
})

test('editor publishes intro and FAQ; anon sees matching visible and structured text', async ({ page, browser }, info) => {
  test.setTimeout(90_000)
  await signIn(page, email, `/admin/obsah?page=${encodeURIComponent(`/region/${region}/s-babatkom`)}`)
  await expect(page.getByRole('heading', { name: 'Obsah pre vyhľadávače' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('admin.png'), fullPage: true, animations: 'disabled' })
  await page.getByLabel('Úvod', { exact: true }).fill(intro)
  await page.getByLabel('Otázka', { exact: true }).first().fill('Môžem dôverovať všetkým údajom?')
  await page.getByLabel('Odpoveď', { exact: true }).first().fill('Vždy sledujte stav overenia. <script>Nie je HTML.</script>')
  await page.getByRole('button', { name: 'Uložiť a zverejniť' }).click()
  await expect(page.getByRole('status')).toHaveText('Obsah bol zverejnený.')
  const anon = await browser.newContext({ viewport: info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 } })
  const view = await anon.newPage()
  await view.goto(`/region/${region}/s-babatkom`)
  await expect(view.getByText(intro, { exact: true })).toBeVisible()
  await expect(view.getByText('Vždy sledujte stav overenia. <script>Nie je HTML.</script>', { exact: true })).toBeVisible()
  const graph = await view.locator('script[type="application/ld+json"]').allTextContents()
  const faq = graph.map((s) => JSON.parse(s)).find((d) => d['@type'] === 'FAQPage')
  expect(faq.mainEntity[0].acceptedAnswer.text).toContain('<script>Nie je HTML.</script>')
  await expect(view.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/region/${region}/s-babatkom$`))
  for (const theme of ['light', 'dark'] as const) {
    await view.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    await view.screenshot({ path: info.outputPath(`landing-${theme}.png`), fullPage: true, animations: 'disabled' })
  }
  await view.evaluate(() => document.documentElement.classList.add('mh-reduced'))
  await view.screenshot({ path: info.outputPath('landing-reduced.png'), fullPage: true, animations: 'disabled' })
  await anon.close()
})

test('public HTML, JSON-LD and discovery exclude premium, demos and private routes', async ({ request, page }, info) => {
  const response = await request.get(`/hotel/${slug}`)
  expect(response.ok()).toBe(true)
  expect(await response.text()).not.toContain(secret)
  const rsc = await request.get(`/hotel/${slug}?_rsc=seo`, { headers: { RSC: '1' } })
  expect(await rsc.text()).not.toContain(secret)
  expect((await request.get(`/hotel/${slug}-draft`)).status()).toBe(404)
  await page.goto(`/hotel/${slug}`)
  const graphs = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s))
  const hotel = graphs.find((g) => g['@type'] === 'Hotel')
  await writeFile(info.outputPath('structured-data.json'), JSON.stringify(graphs, null, 2))
  expect(hotel.name).toBe('SEO test hotel')
  expect(hotel.amenityFeature).toEqual([{ '@type': 'LocationFeatureSpecification', name: 'Bazén', value: true }])
  expect(hotel.aggregateRating).toBeUndefined()
  expect(hotel.geo.latitude).toBe(49)
  const index = await request.get('/sitemap.xml')
  expect(index.ok()).toBe(true)
  expect(await index.text()).toContain('/sitemaps/hotels-0.xml')
  const hotels = await request.get('/sitemaps/hotels-0.xml')
  expect(await hotels.text()).toContain(`/hotel/${slug}`)
  expect(await hotels.text()).not.toContain('hotel-zajaci-skok')
  expect(await hotels.text()).not.toContain(`${slug}-draft`)
  const landings = await request.get('/sitemaps/landings.xml')
  expect(await landings.text()).toContain(`/region/${region}/s-babatkom`)
  expect(await landings.text()).not.toMatch(/\/(admin|ucet|hotelier|hladat|z)\//)
  expect((await request.get('/sitemaps/hotels-999999.xml')).status()).toBe(404)
  expect((await request.get('/sitemaps/nonsense.xml')).status()).toBe(404)
  expect(await (await request.get('/llms.txt')).text()).toContain('Pri pokrytí pod 50 %')
  await page.goto('/hotel/hotel-zajaci-skok')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  const demoGraphs = await page.locator('script[type="application/ld+json"]').allTextContents()
  expect(demoGraphs.join('')).not.toContain('"@type":"Hotel"')
})

test('OG images render and missing hotels stay 404', async ({ request }, info) => {
  test.setTimeout(60_000)
  for (const path of ['/opengraph-image', `/hotel/${slug}/opengraph-image`]) {
    const response = await request.get(path)
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('image/png')
    expect((await response.body()).length).toBeGreaterThan(10000)
    await writeFile(info.outputPath(path.startsWith('/hotel/') ? 'hotel-og.png' : 'site-og.png'), await response.body())
  }
  expect((await request.get('/hotel/nonexistent-seo-test/opengraph-image')).status()).toBe(404)
  expect((await request.get('/hotel/invalid_slug/opengraph-image')).status()).toBe(404)
})


test('collection FAQ matches its metadata and stays readable', async ({ page }, info) => {
  await page.goto('/kolekcie/aquapark-v-hoteli')
  await expect(page.getByRole('heading', { name: 'Časté otázky' })).toBeVisible()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/kolekcie\/aquapark-v-hoteli$/)
  await expect(page.locator('link[hreflang="sk-SK"]')).toHaveCount(1)
  await expect(page.locator('link[hreflang="cs"]')).toHaveCount(0)
  const faq = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s)).find((g) => g['@type'] === 'FAQPage')
  expect(faq.mainEntity).toHaveLength(3)
  await page.screenshot({ path: info.outputPath('collection-light.png'), fullPage: true, animations: 'disabled' })
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.screenshot({ path: info.outputPath('collection-dark.png'), fullPage: true, animations: 'disabled' })
})
