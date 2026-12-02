import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

// Admin + AI extraction (phase 6). The server must run with MOCK_AI=true
// (CI does): extraction then reads a fixture website, no network or API key.
test.describe.configure({ mode: 'serial' })

test('the admin is invisible to parents', async ({ page }) => {
  await signIn(page, 'rodina@demo.malihostia.test', '/admin/hotely')
  const res = await page.goto('/admin/hotely')
  expect(res?.status()).toBe(404)
})

test('editor filters and pages the hotel list in SQL', async ({ page }) => {
  await signIn(page, 'editor@demo.malihostia.test', '/admin/hotely')
  const table = page.getByTestId('admin-hotels')
  await expect(page.getByText(/^Strana 1 z \d+ · spolu \d+$/)).toBeVisible()

  // Name or city, wildcards and filter syntax are inert.
  await page.goto('/admin/hotely?q=Ježka')
  await expect(table.getByRole('link', { name: 'Penzión U Tichého ježka' })).toBeVisible()
  await page.goto('/admin/hotely?q=%25,name.eq.x')
  await expect(page.getByText('Žiadny hotel nezodpovedá filtrom.')).toBeVisible()

  // Every row respects the coverage and status filters.
  await page.goto('/admin/hotely?pokrytie=90&stav=published')
  for (const cell of await table.locator('tbody tr td:nth-child(5)').allInnerTexts()) {
    expect(Number(cell.replace(/\D/g, ''))).toBeLessThanOrEqual(90)
  }
  for (const cell of await table.locator('tbody tr td:nth-child(4)').allInnerTexts()) expect(cell).toBe('Zverejnený')

  // A page past the end is empty and leads back to the last page, keeping the filters.
  await page.goto('/admin/hotely?stav=draft&strana=999')
  await expect(page.getByText('Žiadny hotel nezodpovedá filtrom.')).toBeVisible()
  const [, last] = /^Strana 999 z (\d+) · spolu \d+$/.exec(await page.locator('nav.adm-actions .mx-small').innerText()) ?? []
  expect(last).toBeDefined()
  await expect(page.getByRole('link', { name: 'Predchádzajúca' })).toHaveAttribute('href', `/admin/hotely?stav=draft&strana=${last}`)
})

test('editor fills a new hotel from its website and publishes it', async ({ page }, info) => {
  test.setTimeout(120_000)
  const name = `E2E Hotel ${info.project.name} ${Date.now()}`
  await signIn(page, 'editor@demo.malihostia.test', '/admin/hotely')
  await expect(page).toHaveURL(/\/admin\/hotely/)
  await expect(page.getByTestId('admin-hotels')).toBeVisible()

  await page.getByRole('link', { name: 'Pridať hotel' }).click()
  const form = page.getByTestId('hotel-form')
  await form.getByLabel('Názov').fill(name)
  await form.getByLabel('Región').selectOption({ label: 'Liptov' })
  await form.getByLabel('Obec').fill('Liptovský Ján')
  await form.getByLabel('Web hotela').fill('https://www.demo-hotel.test')
  await form.getByRole('button', { name: 'Vytvoriť hotel' }).click()
  await expect(page).toHaveURL(/\/admin\/hotely\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()

  await page.getByRole('button', { name: 'Spustiť extrakciu' }).click()
  await expect(page.getByText(/Hotovo: \d+ návrhov parametrov/)).toBeVisible({ timeout: 60_000 })
  const review = page.getByTestId('suggestions')
  await expect(review.getByText('„', { exact: false }).first()).toBeVisible()
  await review.getByRole('button', { name: /Schváliť vybrané/ }).click()
  await expect(review.getByText('Žiadne návrhy nečakajú na schválenie.')).toBeVisible({ timeout: 20_000 })

  // Approved values count towards coverage and the index.
  await expect(page.getByText(/^[1-9]\d* \/ \d+$/).first()).toBeVisible()

  // Photos: resized, EXIF-free, credited; they replace the illustrations.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAfklEQVRoge2SAQkAURSD1sQ+y3D9c1wMefyBAXQsfD1NdAMWUH1FdqHeJboBC6i+IrtQ7xLdgAVUX5FdqHeJbsACqq/ILtS7RDdgAdVXZBfqXaIbsIDqK7IL9S7RDVhA9RXZhXqX6AYsoPqK7EK9S3QDFlB9RXah3iW6AY8H/IrjPIjMGf4CAAAAAElFTkSuQmCC',
    'base64',
  )
  await page.getByLabel('Vyberte fotky').setInputFiles({ name: 'bazen.png', mimeType: 'image/png', buffer: png })
  const upload = page.locator('form', { has: page.getByLabel('Vyberte fotky') })
  await upload.getByLabel('Autor / kredit').fill('Hotel E2E')
  await upload.getByRole('button', { name: 'Nahrať fotky' }).click()
  await expect(page.locator('.adm-photo img')).toHaveCount(1, { timeout: 20_000 })

  const basics = page.getByTestId('hotel-form')
  // Publishing needs a map location (publishBlockers).
  await basics.getByLabel('Zemepisná šírka').fill('49.04')
  await basics.getByLabel('Zemepisná dĺžka').fill('19.73')
  await basics.getByLabel('Stav').selectOption('published')
  await basics.getByRole('button', { name: 'Uložiť' }).click()
  await expect(basics.getByText('Uložené.')).toBeVisible()
  // The link opens a new tab; follow its href in this one.
  const href = await page.getByRole('link', { name: 'Zobraziť na webe' }).first().getAttribute('href')
  await page.goto(href!)
  await expect(page).toHaveURL(/\/hotel\//)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Foto: Hotel E2E').first()).toBeAttached()
})

test('weights editor previews the impact before saving', async ({ page }) => {
  await signIn(page, 'editor@demo.malihostia.test', '/admin/metodika')
  const editor = page.locator('details[data-key="kids_pool"]')
  await editor.locator('summary').click()
  await editor.getByLabel('Váhy (0–5) 0–2').fill('0')
  await editor.getByRole('button', { name: 'Náhľad dopadu' }).click()
  await expect(editor.getByTestId('impact')).toBeVisible({ timeout: 20_000 })
  await expect(editor.getByText(/Zmena ovplyvní \d+ hotel/)).toBeVisible()
})
