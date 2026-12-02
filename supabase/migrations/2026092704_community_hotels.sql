-- Parent reviews, data-accuracy reports, hotelier claims and edit
-- suggestions, and hotel analytics events.

-- ---------------------------------------------------------------------------
-- reviews
-- ---------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  -- Set to null when the account is deleted (review stays, anonymised).
  user_id uuid references auth.users (id) on delete set null,
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  -- Public byline snapshot, e.g. "Lucia". Cleared on anonymisation.
  author_name text check (char_length(author_name) <= 40),
  stay_month date not null check (extract(day from stay_month) = 1),
  kids_ages smallint[] not null default '{}',
  -- { "room": 5, "food": 4, ... } on a 1–5 scale
  category_ratings jsonb not null default '{}'::jsonb,
  -- { "<attribute key>": true | false | "unknown" | 1–5 }
  answers jsonb not null default '{}'::jsonb,
  text text check (char_length(text) <= 4000),
  -- [{ "path": "...", "alt": "..." }], max 6
  photos jsonb not null default '[]'::jsonb check (jsonb_array_length(photos) <= 6),
  rating smallint not null check (rating between 1 and 5),
  status public.review_status not null default 'pending',
  moderation_note text,
  published_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reviews_hotel_id_status_idx on public.reviews (hotel_id, status);
create index reviews_user_id_idx on public.reviews (user_id);

create trigger reviews_set_updated_at
before update on public.reviews
for each row execute function public.set_updated_at();

-- Account deletion sets user_id to null (FK action); drop the byline too so
-- the review stays but can no longer be tied to the person (GDPR).
create function public.anonymize_review_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.user_id is not null and new.user_id is null then
    new.author_name := null;
  end if;
  return new;
end;
$$;

create trigger reviews_anonymize_author
before update of user_id on public.reviews
for each row execute function public.anonymize_review_author();

alter table public.reviews enable row level security;

-- Authors see and submit their own reviews; the public reads published
-- reviews through hotel_published_reviews(), which hides user ids and
-- moderation notes.
create policy "reviews_select_own_or_editor" on public.reviews
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_editor()));

create policy "reviews_insert_own_pending" on public.reviews
for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'pending' and published_at is null);

create policy "reviews_update_editor" on public.reviews
for update to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

create policy "reviews_delete_editor" on public.reviews
for delete to authenticated
using ((select public.is_editor()));

revoke all on public.reviews from anon;
-- Authors cannot set moderation fields.
revoke insert on public.reviews from authenticated;
grant insert (user_id, hotel_id, author_name, stay_month, kids_ages, category_ratings, answers, text, photos, rating)
  on public.reviews to authenticated;

create function public.hotel_published_reviews(p_hotel_id uuid)
returns table (
  id uuid,
  author_name text,
  stay_month date,
  kids_ages smallint[],
  category_ratings jsonb,
  text text,
  photos jsonb,
  rating smallint,
  published_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.author_name, r.stay_month, r.kids_ages, r.category_ratings,
         r.text, r.photos, r.rating, r.published_at
  from public.reviews r
  join public.hotels h on h.id = r.hotel_id
  where r.hotel_id = p_hotel_id
    and r.status = 'published'
    and h.status = 'published'
  order by r.published_at desc nulls last;
$$;

revoke execute on function public.hotel_published_reviews(uuid) from public;
grant execute on function public.hotel_published_reviews(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- data_reports ("Nahlásiť nepresnosť")
-- ---------------------------------------------------------------------------
create table public.data_reports (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  attribute_id uuid references public.attributes (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  message text not null check (char_length(message) between 1 and 2000),
  status public.report_status not null default 'open',
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index data_reports_hotel_id_idx on public.data_reports (hotel_id);
create index data_reports_status_idx on public.data_reports (status);

create trigger data_reports_set_updated_at
before update on public.data_reports
for each row execute function public.set_updated_at();

alter table public.data_reports enable row level security;

create policy "data_reports_select_own_or_editor" on public.data_reports
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_editor()));

create policy "data_reports_insert_own" on public.data_reports
for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'open');

create policy "data_reports_update_editor" on public.data_reports
for update to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

revoke all on public.data_reports from anon;

-- ---------------------------------------------------------------------------
-- hotel_claims (hotelier takes over a profile)
-- ---------------------------------------------------------------------------
create table public.hotel_claims (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  method public.claim_method not null,
  status public.moderation_status not null default 'pending',
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index hotel_claims_hotel_id_idx on public.hotel_claims (hotel_id);
create index hotel_claims_user_id_idx on public.hotel_claims (user_id);
-- At most one approved claim per hotel.
create unique index hotel_claims_one_approved_idx on public.hotel_claims (hotel_id) where status = 'approved';

create trigger hotel_claims_set_updated_at
before update on public.hotel_claims
for each row execute function public.set_updated_at();

alter table public.hotel_claims enable row level security;

create policy "hotel_claims_select_own_or_editor" on public.hotel_claims
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_editor()));

create policy "hotel_claims_insert_own_pending" on public.hotel_claims
for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'pending');

create policy "hotel_claims_update_editor" on public.hotel_claims
for update to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

revoke all on public.hotel_claims from anon;

-- True when the caller owns (has claimed) the hotel.
create function public.is_hotel_owner(p_hotel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.hotels h
    where h.id = p_hotel_id and h.claimed_by = (select auth.uid())
  );
$$;

revoke execute on function public.is_hotel_owner(uuid) from public, anon;
grant execute on function public.is_hotel_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- hotel_edit_suggestions (hoteliers never write hotel_attributes directly)
-- ---------------------------------------------------------------------------
create table public.hotel_edit_suggestions (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  attribute_id uuid not null references public.attributes (id) on delete cascade,
  proposed_value jsonb not null,
  proposed_detail text,
  evidence_url text,
  submitted_by uuid references auth.users (id) on delete set null,
  status public.moderation_status not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index hotel_edit_suggestions_hotel_id_idx on public.hotel_edit_suggestions (hotel_id, status);

create trigger hotel_edit_suggestions_set_updated_at
before update on public.hotel_edit_suggestions
for each row execute function public.set_updated_at();

alter table public.hotel_edit_suggestions enable row level security;

create policy "hotel_edit_suggestions_select_owner_or_editor" on public.hotel_edit_suggestions
for select to authenticated
using (public.is_hotel_owner(hotel_id) or (select public.is_editor()));

create policy "hotel_edit_suggestions_insert_owner" on public.hotel_edit_suggestions
for insert to authenticated
with check (
  public.is_hotel_owner(hotel_id)
  and submitted_by = (select auth.uid())
  and status = 'pending'
);

create policy "hotel_edit_suggestions_update_editor" on public.hotel_edit_suggestions
for update to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

revoke all on public.hotel_edit_suggestions from anon;

-- ---------------------------------------------------------------------------
-- hotel_events (raw analytics, service role only) + daily aggregate
-- ---------------------------------------------------------------------------
create table public.hotel_events (
  id bigint generated always as identity primary key,
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  event public.hotel_event_type not null,
  user_id uuid references auth.users (id) on delete set null,
  -- Salted daily hash of the session, never an IP or cookie value.
  session_hash text,
  partner text,
  created_at timestamptz not null default now()
);

create index hotel_events_hotel_created_idx on public.hotel_events (hotel_id, created_at);

alter table public.hotel_events enable row level security;
revoke all on public.hotel_events from anon, authenticated;

create table public.hotel_stats_daily (
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  day date not null,
  views integer not null default 0,
  saves integer not null default 0,
  outbound_clicks integer not null default 0,
  compares integer not null default 0,
  primary key (hotel_id, day)
);

alter table public.hotel_stats_daily enable row level security;

create policy "hotel_stats_daily_select_owner_or_editor" on public.hotel_stats_daily
for select to authenticated
using (public.is_hotel_owner(hotel_id) or (select public.is_editor()));

revoke all on public.hotel_stats_daily from anon;
revoke insert, update, delete on public.hotel_stats_daily from authenticated;
