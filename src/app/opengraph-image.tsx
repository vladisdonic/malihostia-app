import { sk } from '@/copy/sk'
import { ogImage } from '@/lib/seo/og'

export const alt = sk.brand.tagline
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export default async function Image() { return ogImage() }
