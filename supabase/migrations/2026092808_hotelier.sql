-- Hotelier (phase 8): claim requests with a note, and the daily aggregation
-- of anonymous hotel events into hotel_stats_daily for the dashboard.

-- ---------------------------------------------------------------------------
-- hotel_claims: who the requester is (for the editor's call), one open
-- request per user and hotel
-- ---------------------------------------------------------------------------
alter table public.hotel_claims
  add column message text check (char_length(message) <= 500);

create unique index hotel_claims_one_pending_idx on public.hotel_claims (hotel_id, user_id) where status = 'pending';

-- Requesters may not set decision fields (decided_by / decided_at / status
-- beyond the pending default, which RLS also enforces).
revoke insert, update, delete on public.hotel_claims from authenticated;
grant insert (hotel_id, user_id, method, message) on public.hotel_claims to authenticated;
grant update (status, decided_by, decided_at) on public.hotel_claims to authenticated;

-- ---------------------------------------------------------------------------
-- aggregate_hotel_stats(day): unique sessions per event and hotel
-- ---------------------------------------------------------------------------
-- Views, saves and compares count unique sessions (salted daily hash, no
-- IP or cookies stored); outbound clicks count every click.
create function public.aggregate_hotel_stats(p_day date)
returns integer
language sql
security definer
set search_path = ''
as $$
  with agg as (
    select
      e.hotel_id,
      count(distinct e.session_hash) filter (where e.event = 'view') as views,
      count(distinct coalesce(e.user_id::text, e.session_hash)) filter (where e.event = 'save') as saves,
      count(*) filter (where e.event = 'outbound_click') as outbound_clicks,
      count(distinct e.session_hash) filter (where e.event = 'compare') as compares
    from public.hotel_events e
    -- Calendar day in Slovakia.
    where e.created_at >= (p_day::timestamp at time zone 'Europe/Bratislava')
      and e.created_at < ((p_day + 1)::timestamp at time zone 'Europe/Bratislava')
    group by e.hotel_id
  ), up as (
    insert into public.hotel_stats_daily (hotel_id, day, views, saves, outbound_clicks, compares)
    select hotel_id, p_day, views, saves, outbound_clicks, compares from agg
    on conflict (hotel_id, day) do update
      set views = excluded.views,
          saves = excluded.saves,
          outbound_clicks = excluded.outbound_clicks,
          compares = excluded.compares
    returning 1
  )
  select count(*)::integer from up;
$$;

revoke execute on function public.aggregate_hotel_stats(date) from public, anon, authenticated;
