import { expect, test } from '@playwright/test'

test('home renders in Slovak without horizontal scroll', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'sk')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hotely, kde sú deti')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow).toBe(false)
})

test('dev/ui persists theme and reduced transparency across reloads', async ({ page }) => {
  await page.goto('/dev/ui')
  await page.getByRole('button', { name: 'Tmavý' }).click()
  await page.getByRole('button', { name: 'Znížená priehľadnosť' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveClass(/mh-reduced/)
  await expect(page.getByRole('button', { name: 'Tmavý' })).toHaveAttribute('aria-pressed', 'true')
})

test('unknown route shows the 404 copy', async ({ page }) => {
  const res = await page.goto('/neexistuje')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Toto dieťa sa nám niekde zatúlalo.')
})
