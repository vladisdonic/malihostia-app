-- admin_hotel_list: security_invoker view, the caller's RLS decides the rows.
begin;
select plan(8);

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
select '00000000-0000-4000-8000-00000000a001', 'test-admin-list-draft', 'Test Admin List Draft', 'penzion', id, 'Testovo', 49.1, 19.6, 'draft', true
from public.regions order by name limit 1;

insert into public.hotel_scores (hotel_id, age_band, category_key, score, coverage, methodology_version) values
  ('00000000-0000-4000-8000-00000000a001', '0-2', null, null, 0.2, 'test'),
  ('00000000-0000-4000-8000-00000000a001', '3-6', null, null, 0.4, 'test'),
  ('00000000-0000-4000-8000-00000000a001', '3-6', 'room', null, 1, 'test');

insert into public.ai_extraction_runs (id, hotel_id, source_url, status)
values ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000a001', 'https://example.test', 'succeeded');

insert into public.attribute_suggestions (run_id, hotel_id, attribute_id, value, status)
select '00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000a001', a.id, 'true'::jsonb, v.s::public.moderation_status
from (select id from public.attributes order by sort limit 2) a, (values ('pending'), ('rejected')) v(s);

-- ---- anon ------------------------------------------------------------------------
set local role anon;
select throws_ok($$select count(*) from public.admin_hotel_list$$, '42501', null, 'anon has no access to the admin list');
reset role;

-- ---- parent ----------------------------------------------------------------------
select tests.login_as('rodina@demo.malihostia.test');
select is((select count(*)::int from public.admin_hotel_list where id = '00000000-0000-4000-8000-00000000a001'), 0, 'parents do not see drafts');
select is((select count(*)::int from public.admin_hotel_list where status <> 'published'), 0, 'parents see only published hotels');
select is((select coalesce(sum(pending), 0)::int from public.admin_hotel_list), 0, 'parents see no pending suggestions');
select tests.logout();

-- ---- editor ----------------------------------------------------------------------
select tests.login_as('editor@demo.malihostia.test');
select is((select count(*)::int from public.admin_hotel_list), (select count(*)::int from public.hotels), 'editors see every hotel');
select is(
  (select coverage from public.admin_hotel_list where id = '00000000-0000-4000-8000-00000000a001'),
  0.3::double precision,
  'coverage is the mean of the overall scores only'
);
select is((select pending from public.admin_hotel_list where id = '00000000-0000-4000-8000-00000000a001'), 2, 'pending counts only pending suggestions');
select isnt((select region_name from public.admin_hotel_list where id = '00000000-0000-4000-8000-00000000a001'), null, 'region name is joined');
select tests.logout();

select * from finish();
rollback;
