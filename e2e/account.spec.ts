import { expect, test } from '@playwright/test'
import { signIn, uniqueEmail } from './helpers'

// Needs local Supabase with Mailpit (supabase start). Accounts use the
// reserved .test domain and exist only in the local database.
test.describe.configure({ mode: 'serial' })

test('new parent: magic link → onboarding → profile shows the family', async ({ page }) => {
  await signIn(page, uniqueEmail('onboarding'), '/ucet')
  await expect(page).toHaveURL(/\/ucet\/onboarding/)
  await page.getByRole('button', { name: 'Viac detí' }).click()
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await expect(page.getByRole('heading', { name: 'Kedy sa narodili?' })).toBeVisible()
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Žilina' }).click()
  await page.getByRole('button', { name: 'Dokončiť' }).click()
  await expect(page.getByRole('heading', { name: 'Odteraz vidíte skóre pre vaše deti.' })).toBeVisible()
  await page.getByRole('link', { name: 'Pokračovať' }).click()
  await expect(page).toHaveURL(/\/ucet$/)
  await expect(page.getByText('Cestujete z mesta Žilina.')).toBeVisible()
  await expect(page.locator('.det-kid')).toHaveCount(2)
})

test('signed-out heart sends to sign-in; free parent saves to one list', async ({ page }) => {
  await page.goto('/hotel/hotel-zajaci-skok')
  await page.getByRole('link', { name: 'Uložiť do zoznamu' }).first().click()
  await expect(page).toHaveURL(/\/prihlasenie\?dalej=%2Fhotel%2Fhotel-zajaci-skok/)

  await signIn(page, uniqueEmail('lists'), '/hotel/hotel-zajaci-skok')
  // First sign-in goes through onboarding; skip the city.
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Preskočiť' }).click()
  await page.getByRole('link', { name: 'Pokračovať' }).click()
  await expect(page).toHaveURL(/\/hotel\/hotel-zajaci-skok/)

  await page.getByRole('button', { name: 'Uložiť do zoznamu' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Názov nového zoznamu').fill('Leto 2027')
  await dialog.getByRole('button', { name: 'Uložiť' }).click()
  await expect(dialog.getByText('Hotel je v zozname „Leto 2027“')).toBeVisible()
  await dialog.getByRole('link', { name: 'Otvoriť zoznam a zdieľať' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Leto 2027' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Hotel Zajačí skok' })).toBeVisible()
  await page.getByRole('button', { name: 'Pridať poznámku' }).click()
  await page.getByLabel('Poznámka k hotelu').fill('Opýtať sa na tichú izbu.')
  await page.getByRole('button', { name: 'Uložiť poznámku' }).click()
  await expect(page.getByText('Opýtať sa na tichú izbu.')).toBeVisible()

  // Sharing is Premium.
  await page.getByRole('button', { name: /Zdieľať odkazom/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Pošlite zoznam partnerovi jedným odkazom')
})

test('Premium parent shares a list; a signed-in partner joins it', async ({ page, browser }) => {
  await signIn(page, 'premium@demo.malihostia.test', '/ucet/zoznamy')
  await page.getByRole('link', { name: /Víkend v Tatrách/ }).click()
  await page.getByRole('button', { name: /Zdieľať odkazom/ }).click()
  const box = page.locator('.ls-linkbox span')
  await expect(box).toContainText('/z/')
  const shareUrl = `http://${(await box.textContent())!.trim()}`

  const partnerContext = await browser.newContext()
  const partner = await partnerContext.newPage()
  await partner.goto(shareUrl)
  await expect(partner.getByRole('heading', { level: 1, name: 'Víkend v Tatrách' })).toBeVisible()
  await signIn(partner, uniqueEmail('partner'), new URL(shareUrl).pathname)
  await partner.getByRole('button', { name: 'Pokračovať' }).click()
  await partner.getByRole('button', { name: 'Pokračovať' }).click()
  await partner.getByRole('button', { name: 'Preskočiť' }).click()
  await partner.getByRole('link', { name: 'Pokračovať' }).click()
  await partner.getByRole('button', { name: 'Pridať sa k zoznamu' }).click()
  await expect(partner).toHaveURL(/\/ucet\/zoznamy\//)
  await partner.getByRole('button', { name: 'Palec hore' }).first().click()
  await expect(partner.getByRole('button', { name: 'Dali ste palec hore' }).first()).toBeVisible()
  await partnerContext.close()
})
