import { serializeJsonLd, type StructuredData } from '@/lib/seo/jsonld'

export function JsonLd({ data }: { data: StructuredData | StructuredData[] | null }) {
  if (!data) return null
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
}
