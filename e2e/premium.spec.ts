import { expect, test, type Page } from '@playwright/test'
import { signIn, uniqueEmail } from './helpers'

// Premium (phase 5). Gating tests need only local Supabase; the purchase test
// also needs Stripe test keys on the server and runs with E2E_STRIPE=1.
test.describe.configure({ mode: 'serial' })

const HOTEL = '/hotel/hotel-zajaci-skok'

async function newParent(page: Page, next: string) {
  await signIn(page, uniqueEmail('premium'), next)
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Preskočiť' }).click()
  await page.getByRole('link', { name: 'Pokračovať' }).click()
}

test('Premium data is not served to visitors or free members', async ({ page, request }) => {
  expect((await request.get(`/api/hotels/hotel-zajaci-skok/parametre`)).status()).toBe(401)
  expect((await request.post(`/api/hotels/hotel-zajaci-skok/cena`, { data: {} })).status()).toBe(401)

  await newParent(page, HOTEL)
  await expect(page).toHaveURL(new RegExp(HOTEL))
  const params = await page.request.get(`/api/hotels/hotel-zajaci-skok/parametre`)
  expect(params.status()).toBe(403)
  const price = await page.request.post(`/api/hotels/hotel-zajaci-skok/cena`, {
    data: { checkIn: '2027-07-12', checkOut: '2027-07-15', adults: 2, childrenAges: [1, 4], board: 'breakfast' },
  })
  expect(price.status()).toBe(403)

  // Locked rows and the blurred calculator total stay locked.
  await expect(page.getByRole('button', { name: 'Odomknúť kalkulačku' })).toBeVisible()
  await expect(page.getByTestId('calc-result')).toHaveCount(0)

  // Comparison shows only the locked state, no table.
  await page.goto('/porovnanie?h=hotel-zajaci-skok,hotel-bocian-na-komine')
  await expect(page.getByTestId('compare-locked')).toBeVisible()
  await expect(page.getByTestId('compare-table')).toHaveCount(0)
})

test('Premium member sees all parameters, the family price and the comparison', async ({ page }) => {
  // Own account: premium@ is used by the list-sharing test in parallel.
  await signIn(page, 'grant@demo.malihostia.test', `${HOTEL}?deti=1,4`)
  await expect(page).toHaveURL(new RegExp(HOTEL))
  await expect(page.getByText('Vidíte všetky.')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Odomknúť', exact: true })).toHaveCount(0)
  const calc = page.getByTestId('calc-result')
  await expect(calc.getByText('Spolu za pobyt')).toBeVisible({ timeout: 15_000 })
  await expect(calc.getByText(/Dieťa 1 r\., postieľka/)).toBeVisible()

  await page.goto('/porovnanie?h=hotel-zajaci-skok,hotel-bocian-na-komine&deti=1,4&od=2027-07-12&do=2027-07-15')
  const table = page.getByTestId('compare-table')
  await expect(table).toBeVisible()
  await expect(table.getByText('Cena za 3 noci pre vašu rodinu')).toBeVisible()
  const rows = await table.locator('tbody tr').count()
  await page.getByRole('switch', { name: 'Len rozdiely' }).click()
  await expect.poll(() => table.locator('tbody tr').count()).toBeLessThan(rows)

  // Premium filters apply without a paywall.
  await page.goto('/hladat')
  const all = await page.locator('article.mh-card').count()
  await page.goto('/hladat?f=plytky')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const filtered = await page.locator('article.mh-card').count()
  expect(filtered).toBeGreaterThan(0)
  expect(filtered).toBeLessThan(all)

  await page.goto('/premium')
  await expect(page.getByTestId('premium-active')).toBeVisible()
})

test('free member buys Premium in the sheet with a Stripe test card', async ({ page }) => {
  test.skip(process.env.E2E_STRIPE !== '1', 'needs Stripe test keys (E2E_STRIPE=1)')
  test.setTimeout(120_000)

  await newParent(page, HOTEL)
  await page.getByRole('button', { name: 'Odomknúť kalkulačku' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Získať Premium' }).click()
  const pay = sheet.getByRole('button', { name: 'Pokračovať na platbu' })
  await expect(pay).toBeDisabled()
  await sheet.getByRole('checkbox').check()
  await pay.click()

  const stripe = page.frameLocator('iframe[name="embedded-checkout"]')
  await stripe.locator('#cardNumber').fill('4242424242424242', { timeout: 30_000 })
  await stripe.locator('#cardExpiry').fill('12/30')
  await stripe.locator('#cardCvc').fill('123')
  await stripe.locator('#billingName').fill('Test Rodina')
  const postal = stripe.locator('#billingPostalCode')
  if (await postal.isVisible().catch(() => false)) await postal.fill('81101')
  // Stripe validates fields asynchronously; a click during validation is
  // ignored, so retry while the form is still there.
  const submit = stripe.locator('[data-testid="hosted-payment-submit-button"]')
  const done = sheet.getByRole('heading', { name: 'Hotovo.' })
  for (let attempt = 0; attempt < 3; attempt++) {
    await expect(submit).toBeEnabled()
    await submit.click()
    const finished = await done.waitFor({ timeout: 20_000 }).then(
      () => true,
      () => false,
    )
    if (finished || !(await submit.isVisible().catch(() => false))) break
  }
  await expect(sheet.getByRole('heading', { name: 'Hotovo.' })).toBeVisible({ timeout: 60_000 })
  await expect(sheet.getByText(/Premium platí do/)).toBeVisible()
  await sheet.getByRole('button', { name: 'Pokračovať' }).click()
  await expect(page.getByText('Vidíte všetky.')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('calc-result').getByText('Spolu za pobyt')).toBeVisible({ timeout: 15_000 })

  await page.goto('/ucet')
  await expect(page.getByTestId('account-premium').getByRole('button', { name: 'Spravovať predplatné' })).toBeVisible()
})
