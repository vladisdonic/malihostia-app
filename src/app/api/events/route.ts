import { NextResponse } from 'next/server'
import * as z from 'zod'
import { isBot, recordHotelEvent, sessionHash } from '@/lib/analytics/events'
import { listHotels } from '@/lib/catalog/queries'

// Beacon from static (ISR) pages: hotel views and comparisons. Always 204,
// so tracking can never break a page.

const bodySchema = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,120}$/), event: z.enum(['view', 'compare']) })

export async function POST(req: Request) {
  if (isBot(req.headers.get('user-agent'))) return new NextResponse(null, { status: 204 })
  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return new NextResponse(null, { status: 204 })
  const hotel = (await listHotels().catch(() => [])).find((h) => h.slug === parsed.data.slug)
  if (hotel) await recordHotelEvent({ hotelId: hotel.id, event: parsed.data.event, sessionHash: sessionHash(req) })
  return new NextResponse(null, { status: 204 })
}
