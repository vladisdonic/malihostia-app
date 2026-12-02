// Product analytics events (brief §17). Properties never carry personal
// data: no e-mails, no children's ages, no user ids.

export const PRODUCT_EVENTS = [
  'search',
  'filter_apply',
  'hotel_view',
  'paywall_view',
  'checkout_start',
  'premium_activated',
  'outbound_click',
  'review_submitted',
  // Import phase 2: hotel questionnaires (no hotel or person in the props).
  'questionnaire_open',
  'questionnaire_submit',
] as const

export type ProductEvent = (typeof PRODUCT_EVENTS)[number]
export type EventProps = Record<string, string | number | boolean | null>

/** Page URL without the query string (search URLs contain the children's ages). */
export function stripQuery(url: string): string {
  const i = url.search(/[?#]/)
  return i === -1 ? url : url.slice(0, i)
}

/** Private links whose path segment is a credential (shared lists, hotel questionnaires). */
export const TOKEN_PATHS = ['/z/', '/dotaznik/'] as const

/** URL safe to send to analytics: no query string, no link tokens. */
export function analyticsUrl(url: string): string {
  const clean = stripQuery(url)
  const origin = /^https?:\/\/[^/]+/.exec(clean)?.[0] ?? ''
  const prefix = TOKEN_PATHS.find((p) => clean.startsWith(p, origin.length))
  return prefix ? `${origin}${prefix}[token]` : clean
}
