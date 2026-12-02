-- Public editorial landing content; application reads it through anon RLS.
-- Additive migration. Deploy before the phase 9 application; rollback may
-- leave this table in place without affecting previous application versions.
create table public.landing_content (
  path text primary key check (path ~ '^/(region/[a-z0-9-]+(/(s-babatkom|s-predskolakmi|so-skolakmi|s-tinedzermi))?|kolekcie/[a-z0-9-]+)$' and length(path) <= 240),
  intro text not null check (length(trim(intro)) between 20 and 3000),
  faq jsonb not null default '[]' check (jsonb_typeof(faq) = 'array' and jsonb_array_length(faq) <= 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger landing_content_set_updated_at before update on public.landing_content
for each row execute function public.set_updated_at();
alter table public.landing_content enable row level security;
grant select on public.landing_content to anon, authenticated;
grant insert, update, delete on public.landing_content to authenticated;
create policy landing_content_read on public.landing_content for select to anon, authenticated using (true);
create policy landing_content_editor on public.landing_content for all to authenticated
using (public.is_editor()) with check (public.is_editor());
