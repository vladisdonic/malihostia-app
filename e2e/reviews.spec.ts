import { expect, test, type Page } from '@playwright/test'
import { signIn, uniqueEmail } from './helpers'

// Parent review (phase 7): write → moderate → published on the hotel page.
test.describe.configure({ mode: 'serial' })

const HOTEL = 'hotel-bocian-na-komine'

async function newParent(page: Page, next: string) {
  await signIn(page, uniqueEmail('review'), next)
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Preskočiť' }).click()
  await page.getByRole('link', { name: 'Pokračovať' }).click()
}

test('a parent reviews a stay and an editor publishes it', async ({ page, browser }, info) => {
  test.setTimeout(120_000)
  const text = `E2E recenzia ${info.project.name} ${Date.now()}: bazén bol teplý.`

  await newParent(page, `/recenzia/${HOTEL}`)
  await expect(page).toHaveURL(new RegExp(`/recenzia/${HOTEL}`))
  const next = page.getByRole('button', { name: /^Ďalej/ })
  await expect(next).toBeDisabled()
  await page.getByRole('group', { name: 'Mesiac pobytu' }).getByRole('button').nth(1).click()
  await next.click()
  await expect(page.getByRole('heading', { name: 'Koľko rokov mali deti počas pobytu?' })).toBeVisible()
  await page.getByRole('button', { name: 'Pridať dieťa' }).click()
  await next.click()

  // First category: one answer and a rating; the rest skipped.
  await page.locator('.rv-q').first().getByRole('button', { name: 'Áno' }).click()
  await page.getByRole('button', { name: '5 z 5' }).click()
  await next.click()
  for (let k = 0; k < 7; k++) await page.getByRole('button', { name: 'Ďalej bez odpovede' }).click()

  await page.getByLabel('Ako sa vám tam s deťmi páčilo').fill(text)
  await next.click()
  await expect(page.getByRole('heading', { name: 'Pridáte aj fotky?' })).toBeVisible()
  await page.getByRole('button', { name: 'Preskočiť' }).click()
  await expect(page.getByRole('heading', { name: 'Pomohli ste ďalším rodičom.' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Za 3 zverejnené recenzie získate Premium na rok zadarmo.')).toBeVisible()

  // Pending reviews are not public.
  await page.goto(`/hotel/${HOTEL}`)
  await expect(page.getByText(text)).toHaveCount(0)

  // The editor signs in in a separate browser context.
  const editorContext = await browser.newContext()
  const editor = await editorContext.newPage()
  await signIn(editor, 'editor@demo.malihostia.test', '/admin/recenzie')
  const card = editor.getByTestId('review-pending').filter({ hasText: text })
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: 'Zverejniť', exact: true }).click()
  // Published reviews leave the moderation queue.
  await expect(card).toHaveCount(0, { timeout: 30_000 })
  await editorContext.close()

  await page.goto(`/hotel/${HOTEL}`)
  await expect(page.getByText(text)).toBeVisible({ timeout: 20_000 })
})

test('writing a review requires signing in', async ({ page }) => {
  await page.goto(`/recenzia/${HOTEL}`)
  await expect(page).toHaveURL(/\/prihlasenie\?dalej=%2Frecenzia%2F/)
})
