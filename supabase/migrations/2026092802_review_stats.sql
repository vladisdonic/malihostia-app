-- Aggregated parent ratings of published reviews, readable by the public
-- without exposing review rows (sorting "Podľa rodičov", aggregateRating).

create function public.hotel_review_stats()
returns table (hotel_id uuid, rating_avg numeric, review_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select r.hotel_id, round(avg(r.rating)::numeric, 1), count(*)::integer
  from public.reviews r
  join public.hotels h on h.id = r.hotel_id
  where r.status = 'published' and h.status = 'published'
  group by r.hotel_id;
$$;

revoke execute on function public.hotel_review_stats() from public;
grant execute on function public.hotel_review_stats() to anon, authenticated;
