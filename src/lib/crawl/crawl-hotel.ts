import 'server-only'
import { CrawlError, fetchPage } from './fetch-page'
import { normalizeWhitespace, parseHtml } from './html'
import { ALLOW_ALL, parseRobots, type Robots } from './robots'
import { selectLinks } from './select-links'

export interface CrawledPage {
  url: string
  title: string
  text: string
}

export interface CrawlResult {
  startUrl: string
  pages: CrawledPage[]
  skipped: { url: string; reason: string }[]
}

/** Characters kept per page; long pages are mostly repeated menus and footers. */
const MAX_PAGE_CHARS = 14_000

async function loadRobots(start: URL): Promise<Robots> {
  try {
    const res = await fetchPage(new URL('/robots.txt', start).toString(), { maxBytes: 200_000, accept: 'text/plain,*/*;q=0.1' })
    return parseRobots(res.body)
  } catch {
    // No robots.txt (or unreadable) means no restrictions.
    return ALLOW_ALL
  }
}

/** Fetches the start page and up to `maxPages - 1` relevant subpages, politely and in order. */
export async function crawlHotel(startUrl: string, { maxPages = 10 } = {}): Promise<CrawlResult> {
  const skipped: CrawlResult['skipped'] = []
  const first = await fetchPage(startUrl)
  const start = new URL(first.url)
  const robots = await loadRobots(start)
  if (!robots.isAllowed(start.pathname + start.search)) throw new CrawlError('blocked', 'robots.txt disallows the start page')

  const home = parseHtml(first.body, first.url)
  const pages: CrawledPage[] = [{ url: first.url, title: home.title, text: home.text.slice(0, MAX_PAGE_CHARS) }]
  const seen = new Set([first.url])

  for (const url of selectLinks(start, home.links, maxPages * 2)) {
    if (pages.length >= maxPages) break
    const href = url.toString()
    if (seen.has(href)) continue
    seen.add(href)
    if (!robots.isAllowed(url.pathname + url.search)) {
      skipped.push({ url: href, reason: 'robots' })
      continue
    }
    try {
      const res = await fetchPage(href)
      if (seen.has(res.url) && res.url !== href) continue
      seen.add(res.url)
      const parsed = parseHtml(res.body, res.url)
      const text = parsed.text.slice(0, MAX_PAGE_CHARS)
      // Skip near-empty pages and exact duplicates of pages we already have.
      if (text.length < 200 || pages.some((p) => p.text === text)) {
        skipped.push({ url: href, reason: 'empty_or_duplicate' })
        continue
      }
      pages.push({ url: res.url, title: parsed.title, text })
    } catch (err) {
      skipped.push({ url: href, reason: err instanceof CrawlError ? err.code : 'error' })
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  return { startUrl: first.url, pages: pages.map((p) => ({ ...p, text: normalizeWhitespace(p.text) })), skipped }
}
