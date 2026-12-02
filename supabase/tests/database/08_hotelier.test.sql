-- Hotelier: claims cannot approve themselves, edit proposals only for owned
-- hotels, stats only for the owner, aggregation is service-role only.
begin;
select plan(11);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.login_as(p_email text) returns void
language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  if v_id is null then raise exception 'no user %', p_email; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function tests.logout() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

grant execute on all functions in schema tests to anon, authenticated;

create temp table fx on commit drop as
select
  (select id from public.hotels where slug = 'penzion-u-ticheho-jezka') as owned,
  (select id from public.hotels where slug = 'hotel-zajaci-skok') as other,
  (select id from public.attributes where key = 'crib_free') as attr;
grant select on fx to anon, authenticated;

-- A parent asks to take over a hotel.
select tests.login_as('rodina@demo.malihostia.test');
select lives_ok(
  $$insert into public.hotel_claims (hotel_id, user_id, method, message) select other, auth.uid(), 'phone', 'Jana, 0900 000 000' from fx$$,
  'a user can request a claim with a note'
);
select throws_ok(
  $$insert into public.hotel_claims (hotel_id, user_id, method) select other, auth.uid(), 'phone' from fx$$,
  '23505', null, 'one pending request per user and hotel'
);
select throws_ok(
  $$insert into public.hotel_claims (hotel_id, user_id, method, status) select other, auth.uid(), 'phone', 'approved' from fx$$,
  '42501', null, 'requesters cannot approve their own claim'
);
with u as (update public.hotel_claims set status = 'approved' where user_id = auth.uid() returning 1)
select is((select count(*)::int from u), 0, 'requesters cannot update claims');
select throws_ok(
  $$insert into public.hotel_edit_suggestions (hotel_id, attribute_id, proposed_value, submitted_by) select other, attr, 'true'::jsonb, auth.uid() from fx$$,
  '42501', null, 'non-owners cannot propose values'
);
select is((select count(*)::int from public.hotel_stats_daily), 0, 'parents see no hotel stats');
select tests.logout();

-- The owner of the penzión.
select tests.login_as('hotelier@demo.malihostia.test');
select lives_ok(
  $$insert into public.hotel_edit_suggestions (hotel_id, attribute_id, proposed_value, submitted_by) select owned, attr, 'true'::jsonb, auth.uid() from fx$$,
  'the owner proposes a value'
);
select throws_ok(
  $$insert into public.hotel_attributes (hotel_id, attribute_id, value, source, verification) select owned, attr, 'true'::jsonb, 'hotel', 'verified' from fx$$,
  '42501', null, 'owners never write parameter values directly'
);
select ok((select count(*) > 0 from public.hotel_stats_daily where hotel_id = (select owned from fx)), 'the owner sees the stats of the own hotel');
select throws_ok($$select public.aggregate_hotel_stats(current_date)$$, '42501', null, 'aggregation is not callable by users');
select tests.logout();

-- Service role: views count unique sessions, clicks count every click.
insert into public.hotel_events (hotel_id, event, session_hash, created_at)
select other, e, s, (current_date - 1)::timestamp at time zone 'Europe/Bratislava' + interval '12 hours'
from fx, (values ('view'::public.hotel_event_type, 'a'), ('view', 'a'), ('view', 'b'), ('outbound_click', 'a'), ('outbound_click', 'a')) v(e, s);
select public.aggregate_hotel_stats(current_date - 1);
select results_eq(
  $$select views, outbound_clicks from public.hotel_stats_daily where hotel_id = (select other from fx) and day = current_date - 1$$,
  $$values (2, 2)$$,
  'daily aggregate: unique views, all clicks'
);

select * from finish();
rollback;
