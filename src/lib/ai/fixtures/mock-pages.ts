import type { CrawlResult } from '@/lib/crawl/crawl-hotel'

// MOCK_AI: a fictional hotel website, so the admin flow and E2E tests run
// without network access or an API key.
export function mockCrawl(url: string): CrawlResult {
  const base = new URL(url).origin
  return {
    startUrl: `${base}/`,
    skipped: [],
    pages: [
      {
        url: `${base}/`,
        title: 'Demo hotel pre rodiny',
        text: 'Vitajte v našom hoteli pre rodiny s deťmi.\nMáme vnútorný bazén a detský bazén s teplotou vody 32 °C.\nPre deti pripravujeme detské menu každý deň.',
      },
      {
        url: `${base}/izby`,
        title: 'Izby',
        text: 'Rodinná izba pre 4 osoby s dvoma spálňami.\nIzba Štandard od 89 € izba/noc s raňajkami.',
      },
    ],
  }
}
