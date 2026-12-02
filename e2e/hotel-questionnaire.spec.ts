import { expect, test } from '@playwright/test'
import { linkFromMail, serviceClient, signIn } from './helpers'

// Hotel questionnaire (import phase 2): the editor e-mails it, the hotel
// answers without an account, the answers wait in the suggestion review.
// Uses its own fictional hotel; e-mails go to Mailpit.
const NAME = 'Penzión Fiktívny Dotazník'
const SLUG = 'penzion-fiktivny-dotaznik'
const LINK = /\/dotaznik\/[A-Za-z0-9_-]{43}/

async function cleanup() {
  const db = await serviceClient()
  await db.from('hotels').delete().eq('slug', SLUG)
}

test.beforeEach(async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'shared database rows; the admin is a desktop tool')
  await cleanup()
  const db = await serviceClient()
  const { data: region } = await db.from('regions').select('id').order('slug').limit(1).single()
  const email = `recepcia.${Date.now()}@fiktivny-dotaznik.test`
  const { data: hotel, error } = await db
    .from('hotels')
    .insert({ slug: SLUG, name: NAME, property_type: 'penzion', region_id: region!.id, city: 'Fiktívna Ves', lat: 49.1, lng: 19.6, website: 'https://dotaznik.test', email, status: 'published', is_demo: false })
    .select('id')
    .single()
  if (error) throw error
  info.annotations.push({ type: 'hotel', description: hotel.id }, { type: 'email', description: email })
})

test.afterEach(cleanup)

test('a hotel answers the questionnaire and the editor approves it', async ({ page }) => {
  const note = (type: string) => test.info().annotations.find((a) => a.type === type)!.description!
  const hotelId = note('hotel')
  const email = note('email')

  await signIn(page, 'editor@demo.malihostia.test', `/admin/hotely?q=${encodeURIComponent('Fiktívny Dotazník')}`)
  await page.getByLabel(`Označiť ${NAME}`).check()
  const since = Date.now()
  await page.getByRole('button', { name: 'Poslať dotazník (1)' }).click()
  await expect(page.getByText('Dotazník odoslaný: 1.')).toBeVisible({ timeout: 30_000 })

  // A second send within 7 days is skipped.
  await page.getByLabel(`Označiť ${NAME}`).check()
  await page.getByRole('button', { name: 'Poslať dotazník (1)' }).click()
  await expect(page.getByText(/Dotazník odoslaný: 0\. Neodoslané: 1 – .*dotazník odoslaný pred menej ako 7 dňami/)).toBeVisible({ timeout: 30_000 })

  const link = await linkFromMail(email, LINK, since)
  const path = new URL(link).pathname
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1, name: `Údaje o ubytovaní ${NAME}` })).toBeVisible()
  const first = page.getByTestId('questionnaire-question').filter({ has: page.getByRole('radio', { name: 'Áno' }) }).first()
  await first.getByRole('radio', { name: 'Áno' }).check()
  await page.getByLabel('Meno a priezvisko').fill('Jana Fiktívna')
  await page.getByLabel('Funkcia').fill('recepcia')
  await page.getByRole('button', { name: 'Odoslať odpovede' }).click()
  // The confirmation is required.
  await expect(page.getByLabel('Údaje sú pravdivé a môžete ich zverejniť ako údaje od ubytovania.')).toHaveJSProperty('validity.valueMissing', true)
  await page.getByLabel('Údaje sú pravdivé a môžete ich zverejniť ako údaje od ubytovania.').check()
  await page.getByRole('button', { name: 'Odoslať odpovede' }).click()
  await expect(page.getByRole('heading', { name: 'Ďakujeme.' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Dostali sme 1 odpoveď.', { exact: false })).toBeVisible()

  // The link is single-use.
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1, name: 'Tento dotazník už nie je dostupný.' })).toBeVisible()

  await page.goto(`/admin/hotely/${hotelId}`)
  await expect(page.getByTestId('questionnaire-status')).toContainText('Vyplnený')
  const review = page.getByTestId('suggestions')
  await expect(review.getByText('Dotazník hotela', { exact: true })).toBeVisible()
  await expect(review.getByText(/Dotazník hotela: Jana Fiktívna, recepcia/)).toBeVisible()
  await review.getByRole('button', { name: 'Schváliť vybrané (1)' }).click()
  await expect(review.getByText('Žiadne návrhy nečakajú na schválenie.')).toBeVisible({ timeout: 20_000 })

  // Opting out needs a click and stops further questionnaires.
  await page.goto(`${path}/odhlasit`)
  await page.getByRole('button', { name: 'Áno, neposielajte mi ich' }).click()
  await expect(page.getByText('Hotovo. Ďalšie dotazníky vám už nepošleme.')).toBeVisible()
  const db = await serviceClient()
  const { data } = await db.from('hotels').select('questionnaire_opt_out_at').eq('id', hotelId).single()
  expect(data?.questionnaire_opt_out_at).not.toBeNull()
})
