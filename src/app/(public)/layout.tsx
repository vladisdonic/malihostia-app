import { getAttributes } from '@/lib/catalog/queries'
import { PencilFilter } from '@/components/layout/PencilFilter'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteNav } from '@/components/layout/SiteNav'
import { CatalogFactsProvider } from '@/components/viewer/CatalogFacts'

export default async function PublicLayout({ children }: LayoutProps<'/'>) {
  const parameterCount = await getAttributes()
    .then((a) => a.length)
    .catch(() => null)
  return (
    <CatalogFactsProvider value={{ parameterCount }}>
      <PencilFilter />
      <SiteNav />
      <main className="shell-main">{children}</main>
      <SiteFooter />
    </CatalogFactsProvider>
  )
}
