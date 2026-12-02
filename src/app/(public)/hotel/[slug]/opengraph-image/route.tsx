import * as z from 'zod'
import { notFound } from 'next/navigation'
import { getHotel } from '@/lib/catalog/queries'
import { ogImage } from '@/lib/seo/og'

// An explicit route keeps the public URL stable inside the (public) route
// group; file-based image metadata can receive a Next.js route suffix.
export const revalidate = 3600
const slugSchema = z.string().max(200).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
export async function GET(_request: Request, { params }: RouteContext<'/hotel/[slug]/opengraph-image'>) {
  const slug = slugSchema.safeParse((await params).slug)
  if (!slug.success) notFound()
  const hotel = await getHotel(slug.data)
  if (!hotel) notFound()
  return ogImage(hotel)
}
