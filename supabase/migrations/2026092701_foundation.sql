-- Foundation: enums, shared helpers, profiles and roles, subscriptions,
-- premium grants and the access-check functions used by every RLS policy.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.age_band as enum ('0-2', '3-6', '7-12', '13+');
create type public.user_role as enum ('parent', 'hotelier', 'editor', 'admin');
create type public.region_kind as enum ('kraj', 'turisticka_oblast');
create type public.hotel_status as enum ('draft', 'published', 'hidden');
create type public.property_type as enum ('hotel', 'penzion', 'chata', 'rezort', 'aparthotel');
create type public.attribute_value_type as enum ('bool', 'number', 'enum', 'text');
create type public.attribute_source as enum ('editor', 'hotel', 'parents', 'ai');
create type public.verification_status as enum ('verified', 'hotel_claimed', 'parents_reported', 'unknown');
create type public.board_type as enum ('none', 'breakfast', 'half', 'full', 'all_inclusive');
create type public.moderation_status as enum ('pending', 'approved', 'rejected');
create type public.review_status as enum ('pending', 'published', 'rejected');
create type public.report_status as enum ('open', 'resolved', 'dismissed');
create type public.claim_method as enum ('email_domain', 'phone', 'manual');
create type public.hotel_event_type as enum ('view', 'save', 'outbound_click', 'compare');
create type public.premium_grant_reason as enum ('review_reward', 'manual', 'promo');

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  home_city text check (char_length(home_city) <= 120),
  role public.user_role not null default 'parent',
  marketing_consent boolean not null default false,
  marketing_consent_at timestamptz,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
for select to authenticated
using (user_id = (select auth.uid()));

create policy "profiles_update_own" on public.profiles
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- Users may edit only their own non-privileged columns; `role` is changed
-- exclusively by admins through the service role.
revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name, home_city, marketing_consent, marketing_consent_at, onboarded_at)
  on public.profiles to authenticated;

-- A profile row is created for every new auth user.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- subscriptions (written only by the Stripe webhook via service role)
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  status text not null,
  price_id text not null,
  current_period_end timestamptz not null,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index subscriptions_user_id_idx on public.subscriptions (user_id);

create trigger subscriptions_set_updated_at
before update on public.subscriptions
for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;

create policy "subscriptions_select_own" on public.subscriptions
for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.subscriptions from anon;
revoke insert, update, delete on public.subscriptions from authenticated;

-- ---------------------------------------------------------------------------
-- premium_grants (review rewards, manual grants; service role writes)
-- ---------------------------------------------------------------------------
create table public.premium_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reason public.premium_grant_reason not null,
  valid_from timestamptz not null default now(),
  valid_until timestamptz not null,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_until > valid_from)
);

create index premium_grants_user_id_idx on public.premium_grants (user_id);

create trigger premium_grants_set_updated_at
before update on public.premium_grants
for each row execute function public.set_updated_at();

alter table public.premium_grants enable row level security;

create policy "premium_grants_select_own" on public.premium_grants
for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.premium_grants from anon;
revoke insert, update, delete on public.premium_grants from authenticated;

-- ---------------------------------------------------------------------------
-- Access-check functions
-- ---------------------------------------------------------------------------
-- Both take no argument and check only the caller, so nobody can probe
-- another user's role or subscription. Only `authenticated` may execute
-- them; anon policies are written so they never call these functions.

create function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role in ('editor', 'admin')
  );
$$;

create function public.has_premium()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.status in ('active', 'trialing')
      and s.current_period_end > now()
  )
  or exists (
    select 1
    from public.premium_grants g
    where g.user_id = (select auth.uid())
      and now() >= g.valid_from
      and now() < g.valid_until
  );
$$;

revoke execute on function public.is_editor() from public, anon;
revoke execute on function public.has_premium() from public, anon;
grant execute on function public.is_editor() to authenticated;
grant execute on function public.has_premium() to authenticated;

-- Editors may read every profile (moderation, claims).
create policy "profiles_select_editor" on public.profiles
for select to authenticated
using ((select public.is_editor()));
