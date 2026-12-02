import { expect, test } from '@playwright/test'

// Needs a seeded local Supabase (supabase start + db reset).

test.describe('public catalogue', () => {
  test('search from home lands on results with the family in the URL', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('search').getByRole('button', { name: /Kam/ }).click()
    await page.getByRole('button', { name: 'Liptov', exact: true }).click()
    await page.getByRole('button', { name: 'Pridať dieťa' }).click()
    await page.getByRole('group', { name: 'Koľko má rokov?' }).getByRole('button', { name: '1', exact: true }).click()
    await page.getByRole('button', { name: 'Pridať dieťa' }).click()
    await page.getByRole('group', { name: 'Koľko má rokov?' }).getByRole('button', { name: '4', exact: true }).click()
    await page.getByRole('button', { name: 'Hľadať hotely' }).click()
    await expect(page).toHaveURL(/\/hladat\?region=liptov&deti=1%2C4/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/\d+ hotel/)
  })

  test('free filters update the URL; Premium filters open the paywall', async ({ page }) => {
    await page.goto('/hladat?region=liptov')
    const filters = page.getByRole('group', { name: 'Filtre' })
    await filters.getByRole('button', { name: 'Bazén' }).click()
    await expect(page).toHaveURL(/f=bazen/)
    await filters.getByRole('button', { name: /Animátori po slovensky/ }).click()
    await expect(page.getByRole('dialog')).toContainText('Filter Animátori po slovensky je v Premium')
    await expect(page.getByRole('dialog')).toContainText('14,90 €')
  })

  test('map view shows pins and a mini card for the selected hotel', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'desktop', 'desktop shows the map beside the list')
    await page.goto('/hladat?region=liptov&deti=1,4')
    await page.getByRole('button', { name: 'Mapa' }).click()
    const pin = page.getByRole('button', { name: /Rodinný rezort Kamzíčí dvor: skóre/ })
    await pin.click()
    await expect(page.getByRole('link', { name: /Rodinný rezort Kamzíčí dvor/ }).last()).toBeVisible()
  })

  test('comparing two hotels asks for Premium', async ({ page }) => {
    await page.goto('/hladat?region=liptov')
    const boxes = page.getByRole('checkbox', { name: 'Porovnať' })
    await boxes.nth(0).check()
    await boxes.nth(1).check()
    await page.getByRole('button', { name: 'Porovnať (2)' }).click()
    await expect(page.getByRole('dialog')).toContainText('Porovnajte až 4 hotely vedľa seba')
  })

  test('hotel detail shows free parameters and only counts of locked ones', async ({ page }) => {
    await page.goto('/hotel/hotel-zajaci-skok?deti=1,4')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hotel Zajačí skok')
    await expect(page.getByRole('img', { name: /Detský index Hotel Zajačí skok/ })).toBeVisible()
    await expect(page.locator('#det-cat-water').getByText('Detský bazén', { exact: true })).toBeVisible()
    await expect(page.getByText(/ďalších parametrov v Premium|ďalšie parametre v Premium/).first()).toBeVisible()
    // Booking is always free.
    await expect(page.getByRole('link', { name: /Dostupnosť|Pozrieť dostupnosť/ }).first()).toHaveAttribute('rel', 'sponsored nofollow')
  })

  test('premium values never reach the public HTML', async ({ request }) => {
    const html = await (await request.get('/hotel/hotel-zajaci-skok')).text()
    // Premium parameters of this hotel: label and value must not be in HTML or RSC payload.
    for (const premiumOnly of ['Chrániče zásuviek', 'Detská vanička', 'Stráženie detí', '12 € / hod', 'Oplotenie bazéna']) {
      expect(html).not.toContain(premiumOnly)
    }
    expect(html).toContain('Detský bazén')
  })

  test('region × age landing page ranks by the chosen age', async ({ page }) => {
    await page.goto('/region/liptov/s-babatkom')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Liptov s bábätkom')
    await expect(page.getByText('Zoradené podľa skóre pre 0–2')).toBeVisible()
    await expect(page.getByRole('link', { name: 'S bábätkom 0–2' })).toHaveAttribute('aria-current', 'page')
  })

  test('collection lists hotels matching its free criteria', async ({ page }) => {
    await page.goto('/kolekcie/aquapark-v-hoteli')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aquapark v hoteli')
    await expect(page.getByText('Tobogan: áno')).toBeVisible()
  })

  test('methodology uses real examples', async ({ page }) => {
    await page.goto('/metodika')
    await expect(page.getByText('strop 60: neoplotený bazén')).toBeVisible()
    // The lowest-coverage published hotel (other E2E runs may publish new ones).
    await expect(page.getByText(/, pokrytie \d+ %/).first()).toBeVisible()
  })
})
