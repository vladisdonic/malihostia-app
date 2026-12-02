-- Catalog: regions, hotels, attribute catalogue, hotel attribute values
-- (premium-gated by RLS), computed scores, pricing rules, collections.
--
-- Read access: anon + authenticated see published hotels and their free data.
-- Write access: editors/admins only (public.is_editor()); computed tables
-- (hotel_scores) are written by the service role.

-- ---------------------------------------------------------------------------
-- regions
-- ---------------------------------------------------------------------------
create table public.regions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  kind public.region_kind not null,
  parent_id uuid references public.regions (id) on delete set null,
  -- { "north": 49.3, "south": 48.9, "east": 20.3, "west": 19.3 }
  geo_bounds jsonb,
  intro_md text,
  -- { "path": "...", "alt": "...", "credit": "...", "source": "..." }
  hero_image jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index regions_parent_id_idx on public.regions (parent_id);

create trigger regions_set_updated_at
before update on public.regions
for each row execute function public.set_updated_at();

alter table public.regions enable row level security;

create policy "regions_select_public" on public.regions
for select to anon, authenticated
using (true);

create policy "regions_write_editor" on public.regions
for all to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

-- ---------------------------------------------------------------------------
-- hotels
-- ---------------------------------------------------------------------------
create table public.hotels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  property_type public.property_type not null default 'hotel',
  stars smallint check (stars between 1 and 5),
  region_id uuid not null references public.regions (id) on delete restrict,
  city text not null,
  address text,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  website text,
  phone text,
  email text,
  short_description text,
  -- [{ "path": "...", "alt": "...", "credit": "...", "source": "hotel|own|licensed" }]
  photos jsonb not null default '[]'::jsonb check (jsonb_typeof(photos) = 'array'),
  -- Editorial copy shown on cards: up to three highlights and one honest warning.
  highlights text[] not null default '{}' check (cardinality(highlights) <= 3),
  warning text,
  price_from_eur numeric(8, 2) check (price_from_eur >= 0),
  accepts_recreation_vouchers boolean,
  pets_allowed boolean,
  status public.hotel_status not null default 'draft',
  is_demo boolean not null default false,
  claimed_by uuid references auth.users (id) on delete set null,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index hotels_region_id_idx on public.hotels (region_id);
create index hotels_status_idx on public.hotels (status);
create index hotels_claimed_by_idx on public.hotels (claimed_by);
-- Map viewport queries filter by a lat/lng bounding box.
create index hotels_lat_lng_idx on public.hotels (lat, lng);

create trigger hotels_set_updated_at
before update on public.hotels
for each row execute function public.set_updated_at();

alter table public.hotels enable row level security;

create policy "hotels_select_published_anon" on public.hotels
for select to anon
using (status = 'published');

create policy "hotels_select_published_or_editor" on public.hotels
for select to authenticated
using (status = 'published' or (select public.is_editor()) or claimed_by = (select auth.uid()));

create policy "hotels_write_editor" on public.hotels
for all to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

-- ---------------------------------------------------------------------------
-- attribute_categories
-- ---------------------------------------------------------------------------
create table public.attribute_categories (
  key text primary key check (key in ('room', 'food', 'water', 'program', 'safety', 'surroundings', 'parents', 'access')),
  label text not null,
  icon text not null,
  sort smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger attribute_categories_set_updated_at
before update on public.attribute_categories
for each row execute function public.set_updated_at();

alter table public.attribute_categories enable row level security;

create policy "attribute_categories_select_public" on public.attribute_categories
for select to anon, authenticated
using (true);

create policy "attribute_categories_write_editor" on public.attribute_categories
for all to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

-- ---------------------------------------------------------------------------
-- attributes (definitions are public; the premium flag gates values only)
-- ---------------------------------------------------------------------------
create table public.attributes (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9]+(_[a-z0-9]+)*$'),
  category_key text not null references public.attribute_categories (key) on update cascade,
  label text not null,
  help_text text,
  value_type public.attribute_value_type not null,
  unit text,
  -- [{ "value": "daily", "label": "Denne" }]
  enum_options jsonb check (enum_options is null or jsonb_typeof(enum_options) = 'array'),
  -- Rules converting a value to [0, 1], see src/lib/domain/scoring.ts.
  normalizer jsonb not null,
  -- { "0-2": 3, "3-6": 2, "7-12": 0, "13+": 0 }
  weights jsonb not null check (jsonb_typeof(weights) = 'object'),
  -- { "bands": ["0-2"], "when": false, "cap": 60, "reason": "Neoplotený bazén" }
  dealbreaker jsonb,
  -- The attribute is scored only when another attribute has a given value,
  -- e.g. pool fencing only matters when there is a pool:
  -- { "attribute": "pool", "equals": true }
  applies_when jsonb,
  is_premium boolean not null default false,
  is_filterable boolean not null default false,
  -- Subset of filterable attributes offered to free users (~8 filters).
  is_free_filter boolean not null default false,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_free_filter or (is_filterable and not is_premium)),
  check (value_type <> 'enum' or enum_options is not null)
);

create index attributes_category_key_idx on public.attributes (category_key);

create trigger attributes_set_updated_at
before update on public.attributes
for each row execute function public.set_updated_at();

alter table public.attributes enable row level security;

create policy "attributes_select_public" on public.attributes
for select to anon, authenticated
using (true);

create policy "attributes_write_editor" on public.attributes
for all to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

-- ---------------------------------------------------------------------------
-- hotel_attributes (Premium enforcement lives here)
-- ---------------------------------------------------------------------------
create table public.hotel_attributes (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  attribute_id uuid not null references public.attributes (id) on delete cascade,
  -- JSON scalar matching attributes.value_type; null = unknown.
  value jsonb,
  -- Human detail shown next to the value, e.g. "2 spálne, 38 m²".
  detail text,
  source public.attribute_source not null,
  verification public.verification_status not null default 'unknown',
  evidence_url text,
  evidence_quote text,
  verified_at timestamptz,
  verified_by uuid references auth.users (id) on delete set null,
  reports_count integer not null default 0 check (reports_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, attribute_id),
  -- An unknown value can never claim to be verified.
  check (value is not null or verification = 'unknown')
);

create index hotel_attributes_attribute_id_idx on public.hotel_attributes (attribute_id);
create index hotel_attributes_value_gin_idx on public.hotel_attributes using gin (value jsonb_path_ops);

create trigger hotel_attributes_set_updated_at
before update on public.hotel_attributes
for each row execute function public.set_updated_at();

alter table public.hotel_attributes enable row level security;

-- Anonymous visitors: free attributes of published hotels only.
create policy "hotel_attributes_select_free_anon" on public.hotel_attributes
for select to anon
using (
  exists (
    select 1 from public.attributes a
    where a.id = hotel_attributes.attribute_id and not a.is_premium
  )
  and exists (
    select 1 from public.hotels h
    where h.id = hotel_attributes.hotel_id and h.status = 'published'
  )
);

-- Signed-in users: free attributes, or all attributes with Premium.
-- Editors see everything, including drafts (hotels RLS handles visibility).
create policy "hotel_attributes_select_authenticated" on public.hotel_attributes
for select to authenticated
using (
  (select public.is_editor())
  or (
    exists (
      select 1 from public.hotels h
      where h.id = hotel_attributes.hotel_id and h.status = 'published'
    )
    and (
      (select public.has_premium())
      or exists (
        select 1 from public.attributes a
        where a.id = hotel_attributes.attribute_id and not a.is_premium
      )
    )
  )
);

create policy "hotel_attributes_write_editor" on public.hotel_attributes
for all to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

-- Free users see how many premium parameters exist per category, never the
-- values ("+ 7 ďalších parametrov v Premium").
create function public.hotel_locked_counts(p_hotel_id uuid)
returns table (category_key text, locked_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select a.category_key, count(*)::integer
  from public.hotel_attributes ha
  join public.attributes a on a.id = ha.attribute_id
  join public.hotels h on h.id = ha.hotel_id
  where ha.hotel_id = p_hotel_id
    and h.status = 'published'
    and a.is_premium
  group by a.category_key;
$$;

revoke execute on function public.hotel_locked_counts(uuid) from public;
grant execute on function public.hotel_locked_counts(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- hotel_scores (computed by src/lib/domain/scoring.ts, never edited by hand)
-- ---------------------------------------------------------------------------
create table public.hotel_scores (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  age_band public.age_band not null,
  -- null = overall Detský index for the band
  category_key text references public.attribute_categories (key) on update cascade,
  score smallint check (score between 0 and 100),
  coverage numeric(4, 3) not null check (coverage between 0 and 1),
  capped_by text[] not null default '{}',
  methodology_version text not null,
  computed_at timestamptz not null default now(),
  unique nulls not distinct (hotel_id, age_band, category_key)
);

alter table public.hotel_scores enable row level security;

create policy "hotel_scores_select_published_anon" on public.hotel_scores
for select to anon
using (
  exists (
    select 1 from public.hotels h
    where h.id = hotel_scores.hotel_id and h.status = 'published'
  )
);

-- hotels RLS inside the subquery already limits drafts to editors/claimants.
create policy "hotel_scores_select_authenticated" on public.hotel_scores
for select to authenticated
using (
  exists (select 1 from public.hotels h where h.id = hotel_scores.hotel_id)
);

revoke insert, update, delete on public.hotel_scores from anon, authenticated;

-- ---------------------------------------------------------------------------
-- pricing_rules (Premium only)
-- ---------------------------------------------------------------------------
create table public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  season_from date not null,
  season_to date not null,
  room_type text not null,
  base_price_2_adults_night numeric(8, 2) not null check (base_price_2_adults_night >= 0),
  board public.board_type not null,
  -- [{ "age_from": 0, "age_to": 2, "bed": "cot", "type": "free", "value": 0 }]
  child_rules jsonb not null default '[]'::jsonb check (jsonb_typeof(child_rules) = 'array'),
  extra_adult_price numeric(8, 2) check (extra_adult_price >= 0),
  local_tax_per_adult_night numeric(6, 2) not null default 0 check (local_tax_per_adult_night >= 0),
  -- Children younger than this are exempt from the local tax.
  local_tax_child_exempt_under smallint check (local_tax_child_exempt_under between 0 and 26),
  min_nights smallint not null default 1 check (min_nights >= 1),
  source public.attribute_source not null,
  valid_checked_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (season_to >= season_from)
);

create index pricing_rules_hotel_id_idx on public.pricing_rules (hotel_id, season_from);

create trigger pricing_rules_set_updated_at
before update on public.pricing_rules
for each row execute function public.set_updated_at();

alter table public.pricing_rules enable row level security;

create policy "pricing_rules_select_premium" on public.pricing_rules
for select to authenticated
using (
  (select public.is_editor())
  or (
    (select public.has_premium())
    and exists (
      select 1 from public.hotels h
      where h.id = pricing_rules.hotel_id and h.status = 'published'
    )
  )
);

create policy "pricing_rules_write_editor" on public.pricing_rules
for all to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

revoke all on public.pricing_rules from anon;

-- ---------------------------------------------------------------------------
-- collections
-- ---------------------------------------------------------------------------
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  intro_md text,
  -- Same shape as the search filters: { "attributes": ["aquapark"], "bands": [...] }
  filter_definition jsonb not null,
  hero_image jsonb,
  is_published boolean not null default false,
  sort smallint not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger collections_set_updated_at
before update on public.collections
for each row execute function public.set_updated_at();

alter table public.collections enable row level security;

create policy "collections_select_published_anon" on public.collections
for select to anon
using (is_published);

create policy "collections_select_authenticated" on public.collections
for select to authenticated
using (is_published or (select public.is_editor()));

create policy "collections_write_editor" on public.collections
for all to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));
