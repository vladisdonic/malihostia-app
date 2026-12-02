import { describe, expect, it } from 'vitest'
import { parseHtml } from './html'
import { parseRobots } from './robots'
import { scoreLink, selectLinks } from './select-links'

describe('robots.txt', () => {
  const robots = parseRobots(`User-agent: *\nDisallow: /admin\nDisallow: /*.pdf$\nAllow: /admin/public\n\nUser-agent: OtherBot\nDisallow: /`)
  it('applies the longest matching rule of the * group', () => {
    expect(robots.isAllowed('/deti')).toBe(true)
    expect(robots.isAllowed('/admin/users')).toBe(false)
    expect(robots.isAllowed('/admin/public/info')).toBe(true)
    expect(robots.isAllowed('/cennik.pdf')).toBe(false)
    expect(robots.isAllowed('/cennik.pdf?x=1')).toBe(true)
  })
  it('prefers a group naming our bot', () => {
    const own = parseRobots(`User-agent: *\nDisallow: /\n\nUser-agent: MaliHostiaBot\nDisallow: /private`)
    expect(own.isAllowed('/deti')).toBe(true)
    expect(own.isAllowed('/private/x')).toBe(false)
    expect(parseRobots('').isAllowed('/anything')).toBe(true)
  })
})

describe('link selection', () => {
  const start = new URL('https://www.hotel.sk/')
  it('scores family-relevant pages and rejects noise', () => {
    expect(scoreLink(new URL('https://www.hotel.sk/pre-deti'), 'Pre deti')).toBeGreaterThan(scoreLink(new URL('https://www.hotel.sk/o-nas'), 'O nás'))
    expect(scoreLink(new URL('https://www.hotel.sk/cennik.pdf'), 'Cenník')).toBe(-1)
    expect(scoreLink(new URL('https://www.hotel.sk/blog/leto'), 'Blog')).toBe(-1)
    expect(scoreLink(new URL('https://www.hotel.sk/en/rooms'), 'Rooms')).toBe(-1)
  })
  it('keeps same-site pages, dedupes, and caps two per section', () => {
    const links = [
      { href: 'https://hotel.sk/pre-deti', text: 'Pre deti' },
      { href: 'https://www.hotel.sk/pre-deti/', text: 'Deti' },
      { href: 'https://www.hotel.sk/', text: 'Domov' },
      { href: 'https://booking.com/hotel', text: 'Rezervovať izbu' },
      { href: 'https://www.hotel.sk/izby/rodinna', text: 'Rodinná izba' },
      { href: 'https://www.hotel.sk/izby/suita', text: 'Suita izba' },
      { href: 'https://www.hotel.sk/izby/standard', text: 'Štandard izba' },
      { href: 'https://www.hotel.sk/cennik', text: 'Cenník' },
      { href: 'mailto:x@hotel.sk', text: 'mail' },
    ]
    const picked = selectLinks(start, links, 10).map((u) => u.pathname)
    expect(picked).toContain('/cennik')
    expect(picked.filter((p) => p.startsWith('/pre-deti'))).toHaveLength(1)
    expect(picked.filter((p) => p.startsWith('/izby/'))).toHaveLength(2)
    expect(picked).not.toContain('/')
    expect(selectLinks(start, links, 1)).toHaveLength(1)
  })
})

describe('html to text', () => {
  it('decodes entities, drops scripts, keeps blocks and table cells apart', () => {
    const page = parseHtml(
      `<html><head><title>Hotel &amp; deti</title><script>var x=1</script></head><body><nav><a href="/deti">Pre deti</a><a href="#top">Hore</a><a href="tel:123">Tel</a></nav><p>Teplota vody 32&deg;C, detsk&yacute; baz&eacute;n</p><table><tr><td>Izba</td><td>59&nbsp;€</td></tr></table><p>Teplota vody 32&deg;C, detsk&yacute; baz&eacute;n</p></body></html>`,
      'https://www.hotel.sk/',
    )
    expect(page.title).toBe('Hotel & deti')
    expect(page.text).toContain('Teplota vody 32°C, detský bazén')
    expect(page.text).not.toContain('var x')
    expect(page.text.match(/Teplota vody/g)).toHaveLength(1)
    expect(page.text).toMatch(/Izba\s*\|\s*59 €/)
    expect(page.links).toEqual([{ href: 'https://www.hotel.sk/deti', text: 'Pre deti' }])
  })
})
