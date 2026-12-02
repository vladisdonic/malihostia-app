-- Admin + AI extraction (phase 6): editors review AI suggestions, manage
-- photos and change attribute weights with an audit trail. Catalogue writes
-- keep using the existing is_editor() policies; runs and suggestions are
-- written by the service role after the server checked the editor.

-- ---------------------------------------------------------------------------
-- ai_extraction_runs: usage and skipped pages; editors may read
-- ---------------------------------------------------------------------------
alter table public.ai_extraction_runs
  add column skipped jsonb not null default '[]'::jsonb check (jsonb_typeof(skipped) = 'array'),
  add column input_tokens integer,
  add column output_tokens integer,
  add column cost_usd numeric(8, 4),
  add column dropped jsonb not null default '[]'::jsonb check (jsonb_typeof(dropped) = 'array');

create policy "ai_extraction_runs_select_editor" on public.ai_extraction_runs
for select to authenticated
using ((select public.is_editor()));

grant select on public.ai_extraction_runs to authenticated;

-- ---------------------------------------------------------------------------
-- attribute_suggestions: editors read and decide (approve / reject)
-- ---------------------------------------------------------------------------
create policy "attribute_suggestions_select_editor" on public.attribute_suggestions
for select to authenticated
using ((select public.is_editor()));

create policy "attribute_suggestions_update_editor" on public.attribute_suggestions
for update to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

grant select on public.attribute_suggestions to authenticated;
grant update (status, value, detail, reviewed_by, reviewed_at) on public.attribute_suggestions to authenticated;

-- ---------------------------------------------------------------------------
-- pricing_rule_suggestions: price lists found by the extraction
-- ---------------------------------------------------------------------------
create table public.pricing_rule_suggestions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.ai_extraction_runs (id) on delete cascade,
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  -- Same shape as the model output (season_from, room_type, base price, board, child_rules …).
  rule jsonb not null check (jsonb_typeof(rule) = 'object'),
  evidence_quote text not null,
  source_url text not null,
  status public.moderation_status not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index pricing_rule_suggestions_hotel_status_idx on public.pricing_rule_suggestions (hotel_id, status);

alter table public.pricing_rule_suggestions enable row level security;

create policy "pricing_rule_suggestions_select_editor" on public.pricing_rule_suggestions
for select to authenticated
using ((select public.is_editor()));

create policy "pricing_rule_suggestions_update_editor" on public.pricing_rule_suggestions
for update to authenticated
using ((select public.is_editor()))
with check ((select public.is_editor()));

revoke all on public.pricing_rule_suggestions from anon, authenticated;
grant select on public.pricing_rule_suggestions to authenticated;
grant update (status, reviewed_by, reviewed_at) on public.pricing_rule_suggestions to authenticated;

-- ---------------------------------------------------------------------------
-- methodology_changes: audit trail of weight / normalizer edits
-- ---------------------------------------------------------------------------
-- Every change bumps the effective methodology version (METHODOLOGY_VERSION
-- + "r" + change count) and triggers a rescore of all hotels.
create table public.methodology_changes (
  id bigint generated always as identity primary key,
  attribute_id uuid not null references public.attributes (id) on delete cascade,
  before jsonb not null,
  after jsonb not null,
  note text check (char_length(note) <= 500),
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.methodology_changes enable row level security;

create policy "methodology_changes_select_editor" on public.methodology_changes
for select to authenticated
using ((select public.is_editor()));

create policy "methodology_changes_insert_editor" on public.methodology_changes
for insert to authenticated
with check ((select public.is_editor()) and changed_by = (select auth.uid()));

revoke all on public.methodology_changes from anon;
revoke update, delete on public.methodology_changes from authenticated;
grant select, insert on public.methodology_changes to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: hotel photos (public read, editors write)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hotel-photos', 'hotel-photos', true, 8388608, array['image/jpeg', 'image/webp', 'image/png', 'image/avif'])
on conflict (id) do nothing;

create policy "hotel_photos_insert_editor" on storage.objects
for insert to authenticated
with check (bucket_id = 'hotel-photos' and (select public.is_editor()));

create policy "hotel_photos_update_editor" on storage.objects
for update to authenticated
using (bucket_id = 'hotel-photos' and (select public.is_editor()))
with check (bucket_id = 'hotel-photos' and (select public.is_editor()));

create policy "hotel_photos_delete_editor" on storage.objects
for delete to authenticated
using (bucket_id = 'hotel-photos' and (select public.is_editor()));
