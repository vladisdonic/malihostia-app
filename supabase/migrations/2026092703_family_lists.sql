-- Family profile (children), saved lists shared with a partner, alerts.
-- All owner-scoped; deleting the auth user cascades (GDPR erasure).

-- ---------------------------------------------------------------------------
-- children: only birth year and month, never names or photos (GDPR)
-- ---------------------------------------------------------------------------
create table public.children (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  birth_year smallint not null check (birth_year between 1990 and 2100),
  birth_month smallint not null check (birth_month between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index children_user_id_idx on public.children (user_id);

create trigger children_set_updated_at
before update on public.children
for each row execute function public.set_updated_at();

alter table public.children enable row level security;

create policy "children_select_own" on public.children
for select to authenticated using (user_id = (select auth.uid()));
create policy "children_insert_own" on public.children
for insert to authenticated with check (user_id = (select auth.uid()));
create policy "children_update_own" on public.children
for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "children_delete_own" on public.children
for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.children from anon;

-- ---------------------------------------------------------------------------
-- saved lists
-- ---------------------------------------------------------------------------
create table public.saved_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  -- Set only for Premium owners (enforced by the server action); the shared
  -- page reads the list server-side after validating the token.
  share_token text unique check (share_token is null or char_length(share_token) >= 22),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index saved_lists_owner_id_idx on public.saved_lists (owner_id);

create trigger saved_lists_set_updated_at
before update on public.saved_lists
for each row execute function public.set_updated_at();

create table public.saved_list_members (
  list_id uuid not null references public.saved_lists (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);

create index saved_list_members_user_id_idx on public.saved_list_members (user_id);

create table public.saved_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.saved_lists (id) on delete cascade,
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  added_by uuid references auth.users (id) on delete set null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (list_id, hotel_id)
);

create index saved_list_items_hotel_id_idx on public.saved_list_items (hotel_id);

create trigger saved_list_items_set_updated_at
before update on public.saved_list_items
for each row execute function public.set_updated_at();

-- "Palec partnera": one thumbs-up per member per item.
create table public.saved_list_item_votes (
  item_id uuid not null references public.saved_list_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

create index saved_list_item_votes_user_id_idx on public.saved_list_item_votes (user_id);

-- Owner or member of a list. SECURITY DEFINER avoids recursive RLS between
-- saved_lists and saved_list_members.
create function public.can_access_list(p_list_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.saved_lists l
    where l.id = p_list_id and l.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from public.saved_list_members m
    where m.list_id = p_list_id and m.user_id = (select auth.uid())
  );
$$;

create function public.is_list_owner(p_list_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.saved_lists l
    where l.id = p_list_id and l.owner_id = (select auth.uid())
  );
$$;

revoke execute on function public.can_access_list(uuid) from public, anon;
revoke execute on function public.is_list_owner(uuid) from public, anon;
grant execute on function public.can_access_list(uuid) to authenticated;
grant execute on function public.is_list_owner(uuid) to authenticated;

alter table public.saved_lists enable row level security;
alter table public.saved_list_members enable row level security;
alter table public.saved_list_items enable row level security;
alter table public.saved_list_item_votes enable row level security;

revoke all on public.saved_lists, public.saved_list_members, public.saved_list_items, public.saved_list_item_votes from anon;

-- saved_lists: members read, owner manages.
create policy "saved_lists_select_member" on public.saved_lists
for select to authenticated using (public.can_access_list(id));
create policy "saved_lists_insert_own" on public.saved_lists
for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "saved_lists_update_owner" on public.saved_lists
for update to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "saved_lists_delete_owner" on public.saved_lists
for delete to authenticated using (owner_id = (select auth.uid()));

-- saved_list_members: owner adds/removes (invite acceptance runs server-side),
-- members see each other and may leave.
create policy "saved_list_members_select_member" on public.saved_list_members
for select to authenticated using (public.can_access_list(list_id));
create policy "saved_list_members_insert_owner" on public.saved_list_members
for insert to authenticated with check (public.is_list_owner(list_id));
create policy "saved_list_members_delete_owner_or_self" on public.saved_list_members
for delete to authenticated
using (public.is_list_owner(list_id) or user_id = (select auth.uid()));

-- saved_list_items: any member adds and edits notes; owner or author removes.
create policy "saved_list_items_select_member" on public.saved_list_items
for select to authenticated using (public.can_access_list(list_id));
create policy "saved_list_items_insert_member" on public.saved_list_items
for insert to authenticated
with check (public.can_access_list(list_id) and added_by = (select auth.uid()));
create policy "saved_list_items_update_member" on public.saved_list_items
for update to authenticated
using (public.can_access_list(list_id)) with check (public.can_access_list(list_id));
create policy "saved_list_items_delete_owner_or_author" on public.saved_list_items
for delete to authenticated
using (public.is_list_owner(list_id) or added_by = (select auth.uid()));

-- saved_list_item_votes: members vote as themselves.
create policy "saved_list_item_votes_select_member" on public.saved_list_item_votes
for select to authenticated
using (
  exists (
    select 1 from public.saved_list_items i
    where i.id = saved_list_item_votes.item_id and public.can_access_list(i.list_id)
  )
);
create policy "saved_list_item_votes_insert_self" on public.saved_list_item_votes
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.saved_list_items i
    where i.id = saved_list_item_votes.item_id and public.can_access_list(i.list_id)
  )
);
create policy "saved_list_item_votes_delete_self" on public.saved_list_item_votes
for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- alerts (Premium feature; gating enforced by the server action)
-- ---------------------------------------------------------------------------
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  filter_definition jsonb not null,
  channel text not null default 'email' check (channel in ('email')),
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index alerts_user_id_idx on public.alerts (user_id);

create trigger alerts_set_updated_at
before update on public.alerts
for each row execute function public.set_updated_at();

alter table public.alerts enable row level security;

create policy "alerts_select_own" on public.alerts
for select to authenticated using (user_id = (select auth.uid()));
create policy "alerts_insert_own" on public.alerts
for insert to authenticated with check (user_id = (select auth.uid()));
create policy "alerts_update_own" on public.alerts
for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "alerts_delete_own" on public.alerts
for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.alerts from anon;
