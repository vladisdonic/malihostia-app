import * as z from 'zod'
import { publicEnv } from '@/lib/env'

// Hotel photos (hotels.photos jsonb): uploaded by editors to the public
// "hotel-photos" bucket, always with credit and source (brief §14).

export const hotelPhotoSchema = z.object({
  path: z.string().min(1),
  alt: z.string(),
  credit: z.string(),
  source: z.enum(['hotel', 'own', 'licensed']),
  width: z.number().optional(),
  height: z.number().optional(),
})

export type HotelPhoto = z.infer<typeof hotelPhotoSchema>

export function parsePhotos(raw: unknown): HotelPhoto[] {
  return z.array(hotelPhotoSchema).catch([]).parse(raw ?? [])
}

export function photoUrl(path: string, bucket: 'hotel-photos' | 'review-photos' = 'hotel-photos'): string {
  return `${publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`
}
