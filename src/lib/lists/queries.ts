import 'server-only'
import { listHotels, type HotelSummary } from '@/lib/catalog/queries'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export interface ListItemView {
  id: string
  hotel: HotelSummary
  note: string | null
  addedBy: string | null
  votes: string[]
}

export interface ListView {
  id: string
  name: string
  ownerId: string
  isOwner: boolean
  shareToken: string | null
  members: { userId: string; name: string | null; isOwner: boolean }[]
  items: ListItemView[]
}

async function hotelsById(): Promise<Map<string, HotelSummary>> {
  return new Map((await listHotels()).map((h) => [h.id, h]))
}

/** Lists the signed-in user owns or belongs to (RLS-scoped). */
export async function getMyLists(userId: string): Promise<ListView[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('saved_lists')
    .select('id, name, owner_id, share_token, created_at, saved_list_items(id, hotel_id, note, added_by, created_at, saved_list_item_votes(user_id))')
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  const hotels = await hotelsById()
  return Promise.all(
    (data ?? []).map(async (l) => {
      const { data: members } = await supabase.rpc('list_member_names', { p_list_id: l.id })
      return {
        id: l.id,
        name: l.name,
        ownerId: l.owner_id,
        isOwner: l.owner_id === userId,
        shareToken: l.share_token,
        members: (members ?? []).map((m) => ({ userId: m.user_id, name: m.display_name, isOwner: m.is_owner })),
        items: (l.saved_list_items ?? [])
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .filter((i) => hotels.has(i.hotel_id))
          .map((i) => ({
            id: i.id,
            hotel: hotels.get(i.hotel_id)!,
            note: i.note,
            addedBy: i.added_by,
            votes: (i.saved_list_item_votes ?? []).map((v) => v.user_id),
          })),
      }
    }),
  )
}

export async function getMyList(userId: string, id: string): Promise<ListView | null> {
  return (await getMyLists(userId)).find((l) => l.id === id) ?? null
}

/** Shared list by token, read with the service role after the token check. */
export async function getSharedList(token: string): Promise<(Omit<ListView, 'isOwner' | 'members'> & { ownerName: string | null }) | null> {
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(token)) return null
  const admin = createAdminClient()
  const { data } = await admin
    .from('saved_lists')
    .select('id, name, owner_id, share_token, saved_list_items(id, hotel_id, note, added_by, created_at, saved_list_item_votes(user_id))')
    .eq('share_token', token)
    .maybeSingle()
  if (!data) return null
  const { data: owner } = await admin.from('profiles').select('display_name').eq('user_id', data.owner_id).maybeSingle()
  const hotels = await hotelsById()
  return {
    id: data.id,
    name: data.name,
    ownerId: data.owner_id,
    shareToken: data.share_token,
    ownerName: owner?.display_name ?? null,
    items: (data.saved_list_items ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .filter((i) => hotels.has(i.hotel_id))
      .map((i) => ({
        id: i.id,
        hotel: hotels.get(i.hotel_id)!,
        note: i.note,
        addedBy: i.added_by,
        votes: (i.saved_list_item_votes ?? []).map((v) => v.user_id),
      })),
  }
}
