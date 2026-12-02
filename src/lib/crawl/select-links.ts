// Picks the subpages worth reading for a family-hotel profile. Pure, so the
// ranking is unit-tested; the crawler does the I/O.

const POSITIVE: [RegExp, number][] = [
  [/cenn|cenik|ceny|price|tarif/, 10],
  [/det(i|sk)|kids|child|rodin|family|famil/, 10],
  [/ubytov|izb|izieb|room|apartm|suit|pokoj/, 8],
  [/bazen|pool|aquapark|wellness|spa|saun/, 7],
  [/faq|otazk|caste|informac|info|podmien|pravidl|storno/, 6],
  [/strav|restaur|jedl|menu|polpenz|rann?aj|food|dining/, 5],
  [/animac|program|aktivit|klub|ihrisk|herna|zabav/, 6],
  [/sluzb|vybaven|zariaden|service|facilit/, 5],
  [/pobyt|balik|balicek|package|ponuk|akci/, 4],
  [/kontakt|contact|poloh|location|doprav|parkov/, 3],
  [/o-nas|about|hotel/, 2],
]

const NEGATIVE = /blog|novink|news|galeri|gallery|foto|photo|video|kariera|career|job|gdpr|cookie|ochrana-osobn|privacy|sitemap|login|prihlas|kosik|cart|rezervac.*(krok|step)|\/(en|de|pl|hu|ru|uk|it|fr)(\/|$)|\?lang=|[?&](page|p)=\d/
const FILE = /\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|mp4|ics)(\?|$)/i

function strip(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export const MAX_PER_SECTION = 2

export function sameSite(a: URL, b: URL): boolean {
  const host = (u: URL) => u.hostname.toLowerCase().replace(/^www\./, '')
  return host(a) === host(b)
}

export function scoreLink(url: URL, text: string): number {
  const haystack = strip(`${url.pathname} ${url.search} ${text}`)
  if (NEGATIVE.test(haystack) || FILE.test(url.pathname)) return -1
  let score = 0
  for (const [re, weight] of POSITIVE) if (re.test(haystack)) score += weight
  // Shallow pages are usually the section overviews.
  score -= Math.max(0, url.pathname.split('/').filter(Boolean).length - 2)
  return score
}

export function selectLinks(start: URL, links: readonly { href: string; text: string }[], limit: number): URL[] {
  const best = new Map<string, { url: URL; score: number }>()
  for (const link of links) {
    let url: URL
    try {
      url = new URL(link.href)
    } catch {
      continue
    }
    if (!sameSite(url, start) || (url.protocol !== 'http:' && url.protocol !== 'https:')) continue
    url.hash = ''
    const key = `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}${url.search}`
    if (key === `${start.hostname.replace(/^www\./, '')}${start.pathname.replace(/\/$/, '')}${start.search}`) continue
    const score = scoreLink(url, link.text)
    if (score <= 0) continue
    const prev = best.get(key)
    if (!prev || score > prev.score) best.set(key, { url, score })
  }
  // At most two pages per section (e.g. /pobyty/*, /izby/*): packages and
  // single-room pages repeat each other and crowd out "pre deti", FAQ, prices.
  const perSection = new Map<string, number>()
  const out: URL[] = []
  for (const b of [...best.values()].sort((x, y) => y.score - x.score || x.url.pathname.length - y.url.pathname.length)) {
    const parts = b.url.pathname.split('/').filter(Boolean)
    const section = parts.length > 1 ? parts[0] : `/${parts[0] ?? ''}`
    const n = perSection.get(section) ?? 0
    if (n >= MAX_PER_SECTION) continue
    perSection.set(section, n + 1)
    out.push(b.url)
    if (out.length >= limit) break
  }
  return out
}
