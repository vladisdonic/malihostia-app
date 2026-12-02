'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { getUser } from '@/lib/auth/session'
import { listHotels } from '@/lib/catalog/queries'
import { FREE_LIST_LIMIT } from '@/lib/lists/limits'
import { captureError } from '@/lib/sentry/capture-error'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { recordHotelEvent } from '@/lib/analytics/events'


type Result<T = object> = ({ ok: true } & T) | { ok: false; error: 'auth' | 'limit' | 'premium' | 'invalid' | 'failed' }

const uuid = z.uuid()
const nameSchema = z.string().trim().min(1).max(80)
const slugSchema = z.string().regex(/^[a-z0-9-]{1,120}$/)

async function context() {
  const user = await getUser()
  if (!user) return null
  const supabase = await createClient()
  return { user, supabase }
}

async function isPremium(supabase: Awaited<ReturnType<typeof createClient>>): Promise<boolean> {
  const { data } = await supabase.rpc('has_premium')
  return data === true
}

function refresh() {
  revalidatePath('/ucet/zoznamy', 'layout')
}

export async function myListsForSave(): Promise<Result<{ lists: { id: string; name: string; count: number; shared: boolean; hotelSlugs: string[] }[] }>> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  const { data, error } = await ctx.supabase
    .from('saved_lists')
    .select('id, name, share_token, created_at, saved_list_items(hotel_id)')
    .order('created_at', { ascending: true })
  if (error) return { ok: false, error: 'failed' }
  const slugById = new Map((await listHotels()).map((h) => [h.id, h.slug]))
  return {
    ok: true,
    lists: (data ?? []).map((l) => ({
      id: l.id,
      name: l.name,
      count: l.saved_list_items?.length ?? 0,
      shared: !!l.share_token,
      hotelSlugs: (l.saved_list_items ?? []).map((i) => slugById.get(i.hotel_id)).filter((s): s is string => !!s),
    })),
  }
}

async function hotelIdForSlug(slug: string): Promise<string | null> {
  return (await listHotels()).find((h) => h.slug === slug)?.id ?? null
}

export async function createList(input: { name: string; hotelSlug?: string }): Promise<Result<{ id: string }>> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  const name = nameSchema.safeParse(input.name)
  if (!name.success || (input.hotelSlug !== undefined && !slugSchema.safeParse(input.hotelSlug).success)) {
    return { ok: false, error: 'invalid' }
  }
  const { count } = await ctx.supabase.from('saved_lists').select('id', { count: 'exact', head: true }).eq('owner_id', ctx.user.id)
  if ((count ?? 0) >= FREE_LIST_LIMIT && !(await isPremium(ctx.supabase))) return { ok: false, error: 'limit' }

  const { data, error } = await ctx.supabase.from('saved_lists').insert({ owner_id: ctx.user.id, name: name.data }).select('id').single()
  if (error || !data) {
    await captureError(error ?? new Error('no row'), 'lists-create', {}, { userId: ctx.user.id })
    return { ok: false, error: 'failed' }
  }
  if (input.hotelSlug) {
    const added = await addToList({ listId: data.id, hotelSlug: input.hotelSlug })
    if (!added.ok) return added
  }
  refresh()
  return { ok: true, id: data.id }
}

export async function addToList(input: { listId: string; hotelSlug: string }): Promise<Result> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  if (!uuid.safeParse(input.listId).success || !slugSchema.safeParse(input.hotelSlug).success) return { ok: false, error: 'invalid' }
  const hotelId = await hotelIdForSlug(input.hotelSlug)
  if (!hotelId) return { ok: false, error: 'invalid' }
  // RLS allows the insert only for lists the user owns or is a member of.
  const { error } = await ctx.supabase
    .from('saved_list_items')
    .upsert({ list_id: input.listId, hotel_id: hotelId, added_by: ctx.user.id }, { onConflict: 'list_id,hotel_id', ignoreDuplicates: true })
  if (error) {
    await captureError(error, 'lists-add', { listId: input.listId }, { userId: ctx.user.id })
    return { ok: false, error: 'failed' }
  }
  await recordHotelEvent({ hotelId, event: 'save', userId: ctx.user.id })
  refresh()
  return { ok: true }
}

export async function removeFromList(input: { listId: string; hotelSlug: string }): Promise<Result> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  if (!uuid.safeParse(input.listId).success || !slugSchema.safeParse(input.hotelSlug).success) return { ok: false, error: 'invalid' }
  const hotelId = await hotelIdForSlug(input.hotelSlug)
  if (!hotelId) return { ok: false, error: 'invalid' }
  const { error } = await ctx.supabase.from('saved_list_items').delete().eq('list_id', input.listId).eq('hotel_id', hotelId)
  if (error) return { ok: false, error: 'failed' }
  refresh()
  return { ok: true }
}

export async function saveNote(input: { itemId: string; note: string }): Promise<Result> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  const parsed = z.object({ itemId: uuid, note: z.string().trim().max(500) }).safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  const { error } = await ctx.supabase
    .from('saved_list_items')
    .update({ note: parsed.data.note || null })
    .eq('id', parsed.data.itemId)
  if (error) return { ok: false, error: 'failed' }
  refresh()
  return { ok: true }
}

export async function toggleVote(input: { itemId: string }): Promise<Result<{ voted: boolean }>> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  if (!uuid.safeParse(input.itemId).success) return { ok: false, error: 'invalid' }
  const { data: existing } = await ctx.supabase
    .from('saved_list_item_votes')
    .select('item_id')
    .eq('item_id', input.itemId)
    .eq('user_id', ctx.user.id)
    .maybeSingle()
  const { error } = existing
    ? await ctx.supabase.from('saved_list_item_votes').delete().eq('item_id', input.itemId).eq('user_id', ctx.user.id)
    : await ctx.supabase.from('saved_list_item_votes').insert({ item_id: input.itemId, user_id: ctx.user.id })
  if (error) return { ok: false, error: 'failed' }
  refresh()
  return { ok: true, voted: !existing }
}

export async function renameList(input: { listId: string; name: string }): Promise<Result> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  const parsed = z.object({ listId: uuid, name: nameSchema }).safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  const { error } = await ctx.supabase.from('saved_lists').update({ name: parsed.data.name }).eq('id', parsed.data.listId)
  if (error) return { ok: false, error: 'failed' }
  refresh()
  return { ok: true }
}

export async function deleteList(input: { listId: string }): Promise<Result> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  if (!uuid.safeParse(input.listId).success) return { ok: false, error: 'invalid' }
  const { error } = await ctx.supabase.from('saved_lists').delete().eq('id', input.listId).eq('owner_id', ctx.user.id)
  if (error) return { ok: false, error: 'failed' }
  refresh()
  return { ok: true }
}

/** Premium only: creates (once) an unguessable share link for the list. */
export async function shareList(input: { listId: string }): Promise<Result<{ token: string }>> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  if (!uuid.safeParse(input.listId).success) return { ok: false, error: 'invalid' }
  if (!(await isPremium(ctx.supabase))) return { ok: false, error: 'premium' }
  const { data: list } = await ctx.supabase
    .from('saved_lists')
    .select('share_token, owner_id')
    .eq('id', input.listId)
    .maybeSingle()
  if (!list || list.owner_id !== ctx.user.id) return { ok: false, error: 'invalid' }
  if (list.share_token) return { ok: true, token: list.share_token }
  const token = randomBytes(18).toString('base64url')
  const { error } = await ctx.supabase.from('saved_lists').update({ share_token: token }).eq('id', input.listId)
  if (error) {
    await captureError(error, 'lists-share', { listId: input.listId }, { userId: ctx.user.id })
    return { ok: false, error: 'failed' }
  }
  refresh()
  return { ok: true, token }
}

/** A signed-in visitor of a share link joins the list (can add and vote). */
export async function joinSharedList(input: { token: string }): Promise<Result<{ listId: string }>> {
  const ctx = await context()
  if (!ctx) return { ok: false, error: 'auth' }
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(input.token)) return { ok: false, error: 'invalid' }
  // Token check and membership insert need the service role: the visitor is
  // not a member yet, so RLS would hide the list.
  const admin = createAdminClient()
  const { data: list } = await admin.from('saved_lists').select('id, owner_id').eq('share_token', input.token).maybeSingle()
  if (!list) return { ok: false, error: 'invalid' }
  if (list.owner_id !== ctx.user.id) {
    const { error } = await admin
      .from('saved_list_members')
      .upsert({ list_id: list.id, user_id: ctx.user.id }, { onConflict: 'list_id,user_id', ignoreDuplicates: true })
    if (error) {
      await captureError(error, 'lists-join', { listId: list.id }, { userId: ctx.user.id })
      return { ok: false, error: 'failed' }
    }
  }
  refresh()
  return { ok: true, listId: list.id }
}
