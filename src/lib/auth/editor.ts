import 'server-only'
import { notFound, redirect } from 'next/navigation'
import { getViewer, type Viewer } from './session'

/**
 * Admin pages and actions: signed-in editor or admin (role from profiles,
 * checked on the server). Everyone else gets a 404, so the admin area does
 * not advertise itself. RLS enforces the same rule on every write.
 */
export async function requireEditor(next = '/admin'): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) redirect(`/prihlasenie?dalej=${encodeURIComponent(next)}`)
  if (viewer.role !== 'editor' && viewer.role !== 'admin') notFound()
  return viewer
}
