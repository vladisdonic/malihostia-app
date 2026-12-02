-- Hotel import candidates (OSM import, phase 1): a staging queue of real
-- accommodation found in OpenStreetMap. The import script (service role)
-- writes candidates; editors review them in /admin/import and create draft
-- hotels. Nothing here is public; public.hotels is unchanged and linked via
-- hotel_import_candidates.hotel_id.

create type public.import_candidate_status as enum ('new', 'created', 'linked', 'rejected');

create table public.hotel_import_candidates (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('osm')),
  -- 'node/123', 'way/456', 'relation/789' (negative ids = local fixtures)
  source_ref text not null check (source_ref ~ '^(node|way|relation)/-?[0-9]+$'),
  name text not null check (length(name) between 1 and 200),
  property_type public.property_type not null,
  stars smallint check (stars between 1 and 5),
  city text,
  address text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  website text,
  website_domain text,
  -- Sort key for the review queue (PostgREST cannot order by an expression).
  has_website boolean generated always as (website is not null) stored,
  phone text,
  email text,
  district text,
  region_id uuid references public.regions (id) on delete set null,
  raw_tags jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_tags) = 'object'),
  status public.import_candidate_status not null default 'new',
  hotel_id uuid references public.hotels (id) on delete set null,
  duplicate_of uuid references public.hotel_import_candidates (id) on delete set null,
  match_hotel_id uuid references public.hotels (id) on delete set null,
  match_reason text check (match_reason in ('domain', 'name_distance')),
  -- The editor confirmed "not a duplicate"; re-imports never flag it again.
  duplicate_dismissed_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  gone_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_ref)
);

create index hotel_import_candidates_region_status_idx on public.hotel_import_candidates (region_id, status, has_website desc, name);
create index hotel_import_candidates_website_domain_idx on public.hotel_import_candidates (website_domain);
create index hotel_import_candidates_hotel_id_idx on public.hotel_import_candidates (hotel_id);
create index hotel_import_candidates_duplicate_of_idx on public.hotel_import_candidates (duplicate_of);
create index hotel_import_candidates_match_hotel_id_idx on public.hotel_import_candidates (match_hotel_id);

create trigger hotel_import_candidates_set_updated_at
before update on public.hotel_import_candidates
for each row execute function public.set_updated_at();

alter table public.hotel_import_candidates enable row level security;

create policy "hotel_import_candidates_select_editor" on public.hotel_import_candidates
for select to authenticated
using ((select public.is_editor()));

create policy "hotel_import_candidates_update_editor" on public.hotel_import_candidates
for update to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

-- OSM data is only written by the import script (service role); editors
-- change the review state, never the imported facts.
revoke all on public.hotel_import_candidates from anon, authenticated;
grant select on public.hotel_import_candidates to authenticated;
grant update (status, hotel_id, duplicate_of, match_hotel_id, match_reason, duplicate_dismissed_at, decided_by, decided_at)
  on public.hotel_import_candidates to authenticated;
