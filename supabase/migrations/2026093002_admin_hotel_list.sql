-- Admin hotel list read model: one row per hotel with its average overall
-- coverage and pending AI suggestion count, so /admin/hotely can filter
-- (coverage included) and page in SQL instead of loading every hotel, score
-- and suggestion (PostgREST caps responses at 1000 rows).
--
-- security_invoker: the caller's RLS applies to hotels, hotel_scores and
-- attribute_suggestions, so editors see every hotel, a claimant only their
-- own and published ones, and nobody but editors sees pending suggestions.

create view public.admin_hotel_list
with (security_invoker = true) as
select
  h.id,
  h.slug,
  h.name,
  h.city,
  h.status,
  h.is_demo,
  h.last_verified_at,
  h.region_id,
  r.name as region_name,
  -- Mean over the age bands of the overall index; no scores yet = 0.
  coalesce(
    (select avg(s.coverage) from public.hotel_scores s where s.hotel_id = h.id and s.category_key is null),
    0
  )::double precision as coverage,
  (select count(*) from public.attribute_suggestions a where a.hotel_id = h.id and a.status = 'pending')::integer as pending
from public.hotels h
left join public.regions r on r.id = h.region_id;

revoke all on public.admin_hotel_list from public, anon, authenticated;
grant select on public.admin_hotel_list to authenticated;
