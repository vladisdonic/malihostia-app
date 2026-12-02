-- Display names of the owner and members of a saved list, for lists the
-- caller can access ("Martin dal palec hore"). Profiles stay private
-- otherwise; this exposes only the display name, never e-mail or role.

create function public.list_member_names(p_list_id uuid)
returns table (user_id uuid, display_name text, is_owner boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.user_id, p.display_name, (p.user_id = l.owner_id)
  from public.saved_lists l
  join public.profiles p
    on p.user_id = l.owner_id
    or p.user_id in (select m.user_id from public.saved_list_members m where m.list_id = l.id)
  where l.id = p_list_id
    and public.can_access_list(p_list_id);
$$;

revoke execute on function public.list_member_names(uuid) from public, anon;
grant execute on function public.list_member_names(uuid) to authenticated;
