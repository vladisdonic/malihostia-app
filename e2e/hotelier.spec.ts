import { expect, test } from '@playwright/test'
import { serviceClient, signIn, uniqueEmail } from './helpers'

// Hotelier (phase 8): claim by e-mail domain, manual claim reviewed by the
// editor, dashboard, and a proposed value approved into the catalogue.
test.describe.configure({ mode: 'serial' })

const DOMAIN_HOTEL = 'chata-medvedie-labky'

async function releaseDomainHotel() {
  const db = await serviceClient()
  const { data } = await db.from('hotels').select('id').eq('slug', DOMAIN_HOTEL).single()
  await db.from('hotel_claims').delete().eq('hotel_id', data!.id)
  await db.from('hotels').update({ claimed_by: null }).eq('id', data!.id)
}

test('pre hotely landing leads to the claim', async ({ page }) => {
  await page.goto('/pre-hotely')
  await expect(page.getByRole('heading', { name: 'Rodiny vás hľadajú. Ukážte im, čo naozaj ponúkate.' })).toBeVisible()
  await page.getByRole('link', { name: 'Prevziať profil hotela' }).first().click()
  // Signed out: the claim asks for a login first.
  await expect(page).toHaveURL(/\/prihlasenie\?dalej=%2Fhotelier%2Fprevziat/)
})

test('an address on the hotel domain claims the profile at once', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one hotel can be claimed only once')
  test.setTimeout(90_000)
  await releaseDomainHotel()
  try {
    await signIn(page, `e2e.${Date.now()}@medvedie-labky.test`, '/hotelier/prevziat')
    await page.getByRole('button', { name: 'Pokračovať' }).click()
    await page.getByRole('button', { name: 'Pokračovať' }).click()
    await page.getByRole('button', { name: 'Preskočiť' }).click()
    await page.getByRole('link', { name: 'Pokračovať' }).click()
    await expect(page).toHaveURL(/\/hotelier\/prevziat/)

    await page.getByRole('searchbox').fill('Medvedie')
    await page.getByRole('button', { name: 'Hľadať' }).click()
    await page.getByRole('link', { name: /Chata Medvedie labky/ }).click()
    await expect(page.getByRole('radio', { name: /E-mail na doméne hotela/ })).toBeChecked()
    await page.getByRole('button', { name: 'Prevziať profil' }).click()
    await expect(page.getByRole('heading', { name: 'Hotovo. Profil je váš.' })).toBeVisible({ timeout: 15_000 })
    await page.getByRole('link', { name: 'Otvoriť prehľad' }).click()
    await expect(page.getByRole('heading', { name: 'Prehľad', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Medzery v údajoch' })).toBeVisible()
  } finally {
    await releaseDomainHotel()
  }
})

test('other addresses ask for a call and the editor decides', async ({ page, browser }, info) => {
  test.setTimeout(90_000)
  const note = `E2E ${info.project.name} ${Date.now()}, 0900 000 000`
  await signIn(page, uniqueEmail('claim'), '/hotelier/prevziat?q=Zaja')
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Pokračovať' }).click()
  await page.getByRole('button', { name: 'Preskočiť' }).click()
  await page.getByRole('link', { name: 'Pokračovať' }).click()
  await page.getByRole('link', { name: /Hotel Zajačí skok/ }).click()
  await expect(page.getByRole('radio', { name: /Telefonát/ })).toBeChecked()
  await expect(page.getByRole('radio', { name: /E-mail na doméne hotela/ })).toBeDisabled()
  await page.getByLabel('Kto ste a ako vás zastihneme').fill(note)
  await page.getByRole('button', { name: 'Požiadať o overenie' }).click()
  await expect(page.getByRole('heading', { name: 'Žiadosť sme prijali' })).toBeVisible({ timeout: 15_000 })

  const editorContext = await browser.newContext()
  const editor = await editorContext.newPage()
  await signIn(editor, 'editor@demo.malihostia.test', '/admin/hotelieri')
  const card = editor.getByTestId('hotel-claim').filter({ hasText: note })
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: 'Zamietnuť' }).click()
  // Decided claims leave the queue.
  await expect(card).toHaveCount(0, { timeout: 30_000 })
  await editorContext.close()

  await page.goto('/hotelier')
  await expect(page.getByText(/Zamietnutá/)).toBeVisible()
})

test('the owner proposes a value and the editor publishes it', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'shared demo hotel; one writer')
  test.setTimeout(120_000)
  await signIn(page, 'hotelier@demo.malihostia.test', '/hotelier')
  await expect(page).toHaveURL(/\/hotelier\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { name: 'Prehľad', exact: true })).toBeVisible()

  // 90 days of demo stats: the chart and its table.
  await expect(page.getByRole('button', { name: /zobrazení profilu/ })).toBeVisible()
  await page.getByRole('button', { name: 'Zobraziť ako tabuľku' }).click()
  await expect(page.getByRole('columnheader', { name: 'Zobrazenia' })).toBeVisible()
  await page.getByRole('link', { name: '90 dní' }).click()
  await expect(page.getByText(/Posledných 90 dní/)).toBeVisible()

  const gaps = page.locator('#medzery')
  const first = gaps.getByRole('button', { name: /^Doplniť: / }).first()
  const label = ((await first.getAttribute('aria-label')) ?? '').replace('Doplniť: ', '')
  await first.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('heading', { name: label })).toBeVisible()
  if (await sheet.getByRole('button', { name: 'Áno' }).count()) await sheet.getByRole('button', { name: 'Áno' }).click()
  else if (await sheet.getByRole('combobox').count()) await sheet.getByRole('combobox').selectOption({ index: 1 })
  else await sheet.getByLabel(/^Hodnota/).fill('2')
  await sheet.getByLabel('Podrobnosti pre rodičov (nepovinné)').fill('E2E údaj od hotela')
  await sheet.getByRole('button', { name: 'Odoslať na overenie' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Údaj sme poslali na overenie' })).toBeVisible({ timeout: 15_000 })
  await expect(gaps.locator('.hx-gap').filter({ hasText: label }).getByText('Čaká na overenie redakciou')).toBeVisible()

  const editorContext = await browser.newContext()
  const editor = await editorContext.newPage()
  await signIn(editor, 'editor@demo.malihostia.test', '/admin/hotelieri')
  const card = editor.getByTestId('hotel-edit').filter({ hasText: label }).filter({ hasText: 'Penzión U Tichého ježka' })
  await expect(card).toHaveCount(1)
  await card.getByRole('button', { name: 'Schváliť' }).click()
  await expect(card).toHaveCount(0, { timeout: 30_000 })
  await editorContext.close()

  // The value is no longer a gap.
  await page.reload()
  await expect(gaps.locator('.hx-gap').filter({ hasText: label })).toHaveCount(0)
})

test('dashboard supports display modes and rejects a different hotel owner', async ({ page }, info) => {
  await signIn(page, 'hotelier@demo.malihostia.test', '/hotelier')
  await expect(page.getByRole('heading', { name: 'Prehľad', exact: true })).toBeVisible()
  for (const mode of ['light', 'dark', 'reduced'] as const) {
    await page.evaluate((mode) => {
      document.documentElement.setAttribute('data-theme', mode === 'dark' ? 'dark' : 'light')
      document.documentElement.classList.toggle('mh-reduced', mode === 'reduced')
    }, mode)
    await expect(page.getByRole('heading', { name: 'Medzery v údajoch' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expect(page.locator('div.hx-area')).toHaveCSS('opacity', '1')
    for (const control of await page.locator('.hx-gap-act button, .hx-seg a').all()) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    await page.screenshot({ path: info.outputPath(`dashboard-${mode}.png`), fullPage: true, animations: 'disabled' })
  }
  const db = await serviceClient()
  const { data: other, error } = await db.from('hotels').select('id').eq('slug', 'hotel-zajaci-skok').single()
  expect(error).toBeNull()
  const response = await page.goto(`/hotelier/${other!.id}`)
  // Next may stream the 404 boundary with HTTP 200; the protected data must
  // remain absent regardless of streaming response status.
  expect([200, 404]).toContain(response?.status())
  await expect(page.getByRole('heading', { name: 'Prehľad', exact: true })).toHaveCount(0)
  await expect(page.getByText('Toto dieťa sa nám niekde zatúlalo.')).toBeVisible()
})

test('concurrent profile requests commit exactly one owner and audit record', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'database concurrency needs one run')
  const db = await serviceClient()
  const users: string[] = []
  const emails: string[] = []
  let hotelId: string | undefined
  try {
    for (let n = 0; n < 2; n++) {
      const { data, error } = await db.auth.admin.createUser({ email: uniqueEmail(`claim-race-${n}`), email_confirm: true })
      expect(error).toBeNull()
      users.push(data.user!.id)
      emails.push(data.user!.email!)
    }
    const { data: region } = await db.from('regions').select('id').limit(1).single()
    const { data: hotel, error } = await db.from('hotels').insert({
      name: 'Fiktívny hotel súbežných žiadostí', slug: `e2e-claim-race-${Date.now()}`,
      city: 'Test', region_id: region!.id, status: 'published', is_demo: true,
    }).select('id').single()
    expect(error).toBeNull()
    hotelId = hotel!.id
    const results = await Promise.all(users.map((userId) => db.rpc('request_hotel_claim', {
      p_hotel_id: hotelId!, p_user_id: userId, p_automatic: true, p_message: '',
      p_expected_email: emails[users.indexOf(userId)], p_expected_website: '',
    })))
    expect(results.map((r) => r.error)).toEqual([null, null])
    expect(results.map((r) => r.data).sort()).toEqual(['approved', 'taken'])
    const { data: claims } = await db.from('hotel_claims').select('user_id, status').eq('hotel_id', hotelId)
    expect(claims).toHaveLength(1)
    const { data: owned } = await db.from('hotels').select('claimed_by').eq('id', hotelId).single()
    expect(owned!.claimed_by).toBe(claims![0].user_id)
    expect(claims![0].status).toBe('approved')
  } finally {
    if (hotelId) await db.from('hotels').delete().eq('id', hotelId)
    for (const id of users) await db.auth.admin.deleteUser(id)
  }
})
