import 'server-only'
import { createHash } from 'node:crypto'
import { slovakDate } from '@/lib/format/sk'
import { serverEnv } from '@/lib/env.server'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'

// Anonymous hotel analytics (brief §13, §17): a salted daily hash stands in
// for the session; no IP address, cookie or user agent is stored.

export type HotelEvent = 'view' | 'save' | 'outbound_click' | 'compare'

const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|java\//i

export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOTS.test(userAgent)
}

export function sessionHash(req: Request): string {
  const day = slovakDate(new Date())
  const ua = req.headers.get('user-agent') ?? ''
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''
  return createHash('sha256').update(`${day}:${ip}:${ua}:${serverEnv().CRON_SECRET ?? 'malihostia'}`).digest('hex').slice(0, 32)
}

export async function recordHotelEvent(input: { hotelId: string; event: HotelEvent; sessionHash?: string | null; userId?: string | null; partner?: string }): Promise<void> {
  if (!serverEnv().SUPABASE_SERVICE_ROLE_KEY) return
  const { error } = await createAdminClient()
    .from('hotel_events')
    .insert({ hotel_id: input.hotelId, event: input.event, session_hash: input.sessionHash ?? null, user_id: input.userId ?? null, partner: input.partner ?? null })
  if (error) await captureError(new Error(error.message), 'hotel-event', { event: input.event })
}
