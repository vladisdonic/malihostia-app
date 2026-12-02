-- attribute_suggestions.origin (import phase 2) and the OSM source.
begin;
select plan(9);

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

-- ---- fixtures (as owner) ----------------------------------------------------------
insert into public.hotels (id, slug, name, property_type, region_id, city, lat, lng, status, is_demo)
select '00000000-0000-4000-8000-00000000b001', 'test-origin-hotel', 'Test Origin Hotel', 'penzion', id, 'Testovo', 49.1, 19.6, 'draft', true
from public.regions order by name limit 1;

insert into public.ai_extraction_runs (id, hotel_id, source_url, status)
values ('00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-00000000b001', 'https://example.test', 'succeeded');

select throws_ok(
  $$insert into public.attribute_suggestions (hotel_id, attribute_id, value, origin)
    select '00000000-0000-4000-8000-00000000b001', id, 'true'::jsonb, 'ai' from public.attributes order by sort limit 1$$,
  '23514', null, 'an AI suggestion needs its extraction run'
);
select throws_ok(
  $$insert into public.attribute_suggestions (run_id, hotel_id, attribute_id, value, origin)
    select '00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-00000000b001', id, '800'::jsonb, 'osm' from public.attributes order by sort limit 1$$,
  '23514', null, 'an OSM suggestion has no extraction run'
);
select throws_ok(
  $$insert into public.attribute_suggestions (hotel_id, attribute_id, value, origin)
    select '00000000-0000-4000-8000-00000000b001', id, 'true'::jsonb, 'guess' from public.attributes order by sort limit 1$$,
  '23514', null, 'unknown origins are rejected'
);

insert into public.attribute_suggestions (id, hotel_id, attribute_id, value, detail, origin)
select '00000000-0000-4000-8000-00000000b003', '00000000-0000-4000-8000-00000000b001', id, '800'::jsonb, '~800 m vzdušnou čiarou (OpenStreetMap)', 'osm'
from public.attributes where key = 'pharmacy_distance_m';

-- ---- anon and parents --------------------------------------------------------------
set local role anon;
select throws_ok($$select count(*) from public.attribute_suggestions$$, '42501', null, 'anon has no access to suggestions');
reset role;

select tests.login_as('rodina@demo.malihostia.test');
select is((select count(*)::int from public.attribute_suggestions where hotel_id = '00000000-0000-4000-8000-00000000b001'), 0, 'parents see no suggestions');
select tests.logout();

-- ---- editor ----------------------------------------------------------------------
select tests.login_as('editor@demo.malihostia.test');
select is((select origin from public.attribute_suggestions where id = '00000000-0000-4000-8000-00000000b003'), 'osm', 'editors see OSM suggestions');
select lives_ok(
  $$insert into public.hotel_attributes (hotel_id, attribute_id, value, detail, source, verification)
    select '00000000-0000-4000-8000-00000000b001', id, '800'::jsonb, '~800 m', 'osm', 'computed' from public.attributes where key = 'pharmacy_distance_m'$$,
  'editors store OSM values as computed'
);
select lives_ok(
  $$update public.attribute_suggestions set status = 'approved' where id = '00000000-0000-4000-8000-00000000b003'$$,
  'editors approve OSM suggestions'
);
select is((select status::text from public.attribute_suggestions where id = '00000000-0000-4000-8000-00000000b003'), 'approved', 'approval is stored');
select tests.logout();

select * from finish();
rollback;
