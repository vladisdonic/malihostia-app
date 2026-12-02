-- Room capacity for the family price calculator (brief §7: "3 deti a 1
-- prístelka" must pick the cheapest valid arrangement). The base price covers
-- two adults on two standard beds.

alter table public.pricing_rules
  add column standard_beds smallint not null default 2 check (standard_beds between 1 and 12),
  add column extra_beds_max smallint not null default 1 check (extra_beds_max between 0 and 6),
  add column cots_max smallint not null default 1 check (cots_max between 0 and 4);

comment on column public.pricing_rules.standard_beds is 'Regular beds in the room; two are covered by the base price.';
comment on column public.pricing_rules.extra_beds_max is 'Maximum extra beds (prístelky) the room takes.';
comment on column public.pricing_rules.cots_max is 'Maximum cots (postieľky) the room takes.';
