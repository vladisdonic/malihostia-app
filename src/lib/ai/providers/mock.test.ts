import { describe, expect, it } from 'vitest'
import { ATTRIBUTES } from '../../../../scripts/seed/attributes'
import { mockCrawl } from '../fixtures/mock-pages'
import { validateSuggestions } from '../validate-suggestions'
import { mockProvider } from './mock'

describe('mock extraction', () => {
  it('finds the fixture facts with quotes that pass validation', async () => {
    const crawl = mockCrawl('https://www.demo-hotel.test/x')
    const res = await mockProvider.extract({ hotelName: 'Demo', pages: crawl.pages, attributes: ATTRIBUTES })
    const checked = validateSuggestions(res.output.attributes, ATTRIBUTES, crawl.pages)
    expect(checked.dropped).toEqual([])
    expect(checked.kept.map((k) => k.key).sort()).toEqual(['family_room', 'kids_menu', 'kids_pool', 'pool'])
  })
})
