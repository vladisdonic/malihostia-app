import type { Metadata } from 'next'
import { publicEnv } from '@/lib/env'
import { sk } from '@/copy/sk'

export function absoluteUrl(path: string): string {
  return new URL(path, publicEnv.NEXT_PUBLIC_SITE_URL).href
}

/** Only emit existing translations. Add cs here when Czech pages exist. */
export function languageAlternates(path: string) {
  return { 'sk-SK': absoluteUrl(path) }
}

export function pageMetadata(path: string, title: string, description: string, index = true): Metadata {
  const images = [{ url: '/opengraph-image', width: 1200, height: 630, alt: sk.brand.tagline }]
  return {
    title, description,
    alternates: { canonical: path, languages: languageAlternates(path) },
    ...(!index ? { robots: { index: false, follow: true } } : {}),
    openGraph: { type: 'website', locale: 'sk_SK', siteName: sk.brand.name, title, description, url: absoluteUrl(path), images },
    twitter: { card: 'summary_large_image', title, description, images: images.map((i) => i.url) },
  }
}
