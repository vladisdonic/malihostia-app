import { NotFoundContent } from '@/components/layout/NotFoundContent'
import { PencilFilter } from '@/components/layout/PencilFilter'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteNav } from '@/components/layout/SiteNav'

// Unmatched URLs render outside the (public) group, so bring the shell along.
export default function NotFound() {
  return (
    <>
      <PencilFilter />
      <SiteNav />
      <main className="shell-main">
        <NotFoundContent />
      </main>
      <SiteFooter />
    </>
  )
}
