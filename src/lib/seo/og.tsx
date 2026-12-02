import 'server-only'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import sharp from 'sharp'
import { sk } from '@/copy/sk'
import type { HotelSummary } from '@/lib/catalog/queries'
import { publicEnv } from '@/lib/env'
import type { AgeBand } from '@/lib/domain/types'
import tokens from '../../../design/design-system/tokens.json'

const font = readFile(join(process.cwd(), 'src/assets/fonts/Figtree-Regular.ttf'))
function color(name: string): string {
  const value = tokens.color.tokens.find((t) => t.name === name)?.value
  if (!value || typeof value === 'string') throw new Error(`Missing OG token: ${name}`)
  return value.light
}

/** Only our licensed/editor-uploaded Storage images; bound time and bytes. */
async function photoData(hotel?: HotelSummary): Promise<string | undefined> {
  const photo = hotel?.photos[0]
  if (!photo || !publicEnv.NEXT_PUBLIC_SUPABASE_URL || !photo.url.startsWith(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/hotel-photos/`)) return
  try {
    const source = new URL(photo.url)
    if (source.origin !== new URL(publicEnv.NEXT_PUBLIC_SUPABASE_URL).origin || !source.pathname.startsWith('/storage/v1/object/public/hotel-photos/')) return
    const response = await fetch(source, { signal: AbortSignal.timeout(4000), redirect: 'error' })
    if (!response.ok || !response.body) return
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.length
        if (total > 5_000_000) return
        chunks.push(value)
      }
    } finally { await reader.cancel() }
    const image = await sharp(Buffer.concat(chunks), { limitInputPixels: 16_000_000 }).resize(560, 630, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer()
    return `data:image/jpeg;base64,${image.toString('base64')}`
  } catch { return undefined }
}

export async function ogImage(hotel?: HotelSummary) {
  const [fontData, photo] = await Promise.all([font, photoData(hotel)])
  const bands: AgeBand[] = ['13+', '7-12', '3-6', '0-2']
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', background: color('canvas'), color: color('ink'), fontFamily: 'Figtree' }}>
      <div style={{ display: 'flex', flexDirection: 'column', padding: 48, width: photo ? 700 : 1200 }}>
        <div style={{ fontSize: 26, color: color('smrek') }}>{sk.brand.name}</div>
        <div style={{ fontSize: hotel ? (hotel.name.length > 55 ? 32 : 40) : 52, lineHeight: 1.1, marginTop: 16 }}>{hotel ? (hotel.name.length > 100 ? hotel.name.slice(0, 97) + '…' : hotel.name) : sk.brand.tagline}</div>
        {hotel ? <div style={{ fontSize: 22, marginTop: 12 }}>{`${hotel.city} · ${hotel.region.name}${hotel.isDemo ? ' · DEMO' : ''}`}</div> : <div style={{ fontSize: 24, marginTop: 20 }}>{sk.meta.description}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', marginTop: 28, paddingLeft: 16 }}>
          <div style={{ position: 'absolute', top: 0, left: 26, width: 32, height: 272, background: color('zarubna'), borderRadius: 3 }} />
          {bands.map((band) => {
            const score = hotel?.scores[band].score ?? null
            return <div key={band} style={{ display: 'flex', alignItems: 'center', height: 64, gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', width: 225, position: 'relative' }}>
                <div style={{ fontSize: 20, marginLeft: 62 }}>{`${sk.ageBands[band].label} · ${sk.ageBands[band].name}`}</div>
                <div style={{ width: hotel ? (score === null ? 100 : 70 + score * 1.3) : 170, height: 4, marginTop: 6, background: color(sk.ageBands[band].token) }} />
              </div>
              <div style={{ fontSize: score === null ? 20 : 32 }}>{hotel ? (score === null ? sk.zarubna.lowData : String(score)) : sk.zarubna.title}</div>
            </div>
          })}
        </div>
      </div>
      {photo ? <div style={{ display: 'flex', position: 'relative', width: 500, height: 630 }}>
        {/* ImageResponse requires an ordinary image element, not next/image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={hotel?.photos[0].alt ?? ''} width={500} height={630} style={{ objectFit: 'cover' }} />
        <div style={{ position: 'absolute', bottom: 16, left: 16, right: 16, background: color('surface'), color: color('ink'), fontSize: 16, padding: 8 }}>{hotel?.photos[0].credit}</div>
      </div> : null}
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'Figtree', data: fontData.buffer.slice(fontData.byteOffset, fontData.byteOffset + fontData.byteLength) as ArrayBuffer, weight: 400, style: 'normal' }] },
  )
}
