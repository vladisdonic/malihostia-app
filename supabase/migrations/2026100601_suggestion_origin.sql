-- Import phase 2: attribute suggestions come from AI extraction runs, from
-- OSM geodata (scripts/import/enrich-osm.ts) or from a hotel questionnaire.
-- Only AI suggestions belong to an extraction run.

alter table public.attribute_suggestions
  alter column run_id drop not null,
  add column origin text not null default 'ai' check (origin in ('ai', 'osm', 'questionnaire')),
  add constraint attribute_suggestions_run_matches_origin check ((origin = 'ai') = (run_id is not null));

create index attribute_suggestions_origin_status_idx on public.attribute_suggestions (origin, status);
