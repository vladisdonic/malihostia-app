import type { Metadata, Viewport } from 'next'
import { fontVariables } from './fonts'
import { sk } from '@/copy/sk'
import { publicEnv } from '@/lib/env'
import { siteIndexable } from '@/lib/seo/indexable'
import { displayPreferencesScript } from '@/lib/preferences/display'
import { SiteAnalytics } from '@/components/viewer/SiteAnalytics'
import { ViewerProvider } from '@/components/viewer/ViewerProvider'
import './globals.css'

export const metadata: Metadata = {
  robots: siteIndexable() ? undefined : { index: false, follow: false },
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
  title: {
    default: sk.meta.title,
    template: `%s · ${sk.brand.name}`,
  },
  description: sk.meta.description,
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbf7f1' },
    { media: '(prefers-color-scheme: dark)', color: '#141a1a' },
  ],
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="sk" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme / reduced transparency before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: displayPreferencesScript }} />
      </head>
      <body>
        <ViewerProvider>{children}</ViewerProvider>
        <SiteAnalytics />
      </body>
    </html>
  )
}
