-- Hotel import candidates: editors review, only the service role writes OSM data.
begin;
select plan(12);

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

-- ---- service role writes candidates ----------------------------------------------
set local role service_role;
select lives_ok(
  $$insert into public.hotel_import_candidates (source, source_ref, name, property_type, lat, lng)
    values ('osm', 'node/-100', 'Test Penzión', 'penzion', 49.08, 19.61)$$,
  'the service role inserts candidates'
);
reset role;

select throws_ok(
  $$insert into public.hotel_import_candidates (source, source_ref, name, property_type, lat, lng)
    values ('osm', 'node/-100', 'Duplicate', 'penzion', 49.08, 19.61)$$,
  '23505', null, 'one candidate per OSM element'
);
select throws_ok(
  $$insert into public.hotel_import_candidates (source, source_ref, name, property_type, lat, lng)
    values ('osm', 'garbage', 'Bad ref', 'penzion', 49.08, 19.61)$$,
  '23514', null, 'source_ref must be an OSM element reference'
);

-- ---- anon ------------------------------------------------------------------------
set local role anon;
select throws_ok(
  $$select count(*) from public.hotel_import_candidates$$,
  '42501', null, 'anon has no access to candidates'
);
reset role;

-- ---- parent ----------------------------------------------------------------------
select tests.login_as('rodina@demo.malihostia.test');
select is((select count(*)::int from public.hotel_import_candidates where source_ref = 'node/-100'), 0, 'parents see no candidates');
with u as (update public.hotel_import_candidates set status = 'rejected' where source_ref = 'node/-100' returning 1)
select is((select count(*)::int from u), 0, 'parents cannot decide candidates');
select tests.logout();

-- ---- editor ----------------------------------------------------------------------
select tests.login_as('editor@demo.malihostia.test');
select is((select count(*)::int from public.hotel_import_candidates where source_ref = 'node/-100'), 1, 'editors see candidates');
with u as (
  update public.hotel_import_candidates
  set status = 'rejected', decided_by = auth.uid(), decided_at = now()
  where source_ref = 'node/-100'
  returning 1
)
select is((select count(*)::int from u), 1, 'editors decide candidates');
select throws_ok(
  $$update public.hotel_import_candidates set name = 'Forged' where source_ref = 'node/-100'$$,
  '42501', null, 'editors cannot rewrite imported data'
);
select throws_ok(
  $$update public.hotel_import_candidates set lat = 48.1 where source_ref = 'node/-100'$$,
  '42501', null, 'editors cannot move a candidate'
);
select throws_ok(
  $$insert into public.hotel_import_candidates (source, source_ref, name, property_type, lat, lng)
    values ('osm', 'node/-101', 'Editor insert', 'hotel', 49.08, 19.61)$$,
  '42501', null, 'editors cannot insert candidates'
);
select throws_ok(
  $$delete from public.hotel_import_candidates where source_ref = 'node/-100'$$,
  '42501', null, 'editors cannot delete candidates'
);
select tests.logout();

select * from finish();
rollback;
