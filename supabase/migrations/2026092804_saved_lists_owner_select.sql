-- INSERT ... RETURNING on saved_lists failed RLS: the SELECT policy relied on
-- can_access_list(id), a STABLE function whose snapshot does not include the
-- row being inserted. Owners now match directly on owner_id.

drop policy "saved_lists_select_member" on public.saved_lists;

create policy "saved_lists_select_member" on public.saved_lists
for select to authenticated
using (owner_id = (select auth.uid()) or public.can_access_list(id));
