-- hotel_questionnaires (import phase 2): editors read, only the service role writes
-- and submits answers through submit_hotel_questionnaire().
begin;
select plan(14);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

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
select '00000000-0000-4000-8000-00000000c001', 'test-questionnaire-hotel', 'Test Questionnaire Hotel', 'penzion', id, 'Testovo', 49.1, 19.6, 'draft', true
from public.regions order by name limit 1;

insert into public.hotel_questionnaires (id, hotel_id, token_hash, email, attribute_ids)
select '00000000-0000-4000-8000-00000000c002', '00000000-0000-4000-8000-00000000c001', encode(extensions.digest('token-ok', 'sha256'), 'hex'), 'recepcia@test.test',
  array(select id from public.attributes where key in ('elevator', 'pharmacy_distance_m'));
insert into public.hotel_questionnaires (hotel_id, token_hash, email, attribute_ids, expires_at)
select '00000000-0000-4000-8000-00000000c001', encode(extensions.digest('token-old', 'sha256'), 'hex'), 'recepcia@test.test',
  array(select id from public.attributes where key = 'elevator'), now() - interval '1 day';

create function tests.answers(p jsonb) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('attribute_id', a.id, 'value', p->a.key, 'detail', 'pri recepcii'))
  from public.attributes a where p ? a.key
$$;
grant execute on function tests.answers(jsonb) to service_role;

-- ---- anon, parents, editors ---------------------------------------------------------
set local role anon;
select throws_ok($$select count(*) from public.hotel_questionnaires$$, '42501', null, 'anon has no access');
select throws_ok($$select public.submit_hotel_questionnaire('x', '[]', 'A', 'B')$$, '42501', null, 'anon cannot submit');
reset role;

select tests.login_as('rodina@demo.malihostia.test');
select is((select count(*)::int from public.hotel_questionnaires), 0, 'parents see no questionnaires');
select throws_ok($$select public.submit_hotel_questionnaire('x', '[]', 'A', 'B')$$, '42501', null, 'signed-in users cannot submit');
select tests.logout();

select tests.login_as('editor@demo.malihostia.test');
select is((select count(*)::int from public.hotel_questionnaires where hotel_id = '00000000-0000-4000-8000-00000000c001'), 2, 'editors see questionnaires');
select throws_ok(
  $$insert into public.hotel_questionnaires (hotel_id, token_hash, email, attribute_ids) values ('00000000-0000-4000-8000-00000000c001', repeat('a', 64), 'x@y.z', '{}')$$,
  '42501', null, 'editors cannot create questionnaires directly'
);
select tests.logout();

-- ---- submitting (service role) ----------------------------------------------------
set local role service_role;
select throws_ok(
  $$select public.submit_hotel_questionnaire(encode(extensions.digest('token-ok', 'sha256'), 'hex'), tests.answers('{"elevator": "áno"}'), 'Jana', 'recepcia')$$,
  'P0001', 'invalid answer value', 'values must match the attribute type'
);
select throws_ok(
  $$select public.submit_hotel_questionnaire(encode(extensions.digest('token-ok', 'sha256'), 'hex'), tests.answers('{"kids_menu": true}'), 'Jana', 'recepcia')$$,
  'P0001', 'attribute not in questionnaire', 'only the frozen questions can be answered'
);
select throws_ok(
  $$select public.submit_hotel_questionnaire(encode(extensions.digest('token-ok', 'sha256'), 'hex'), tests.answers('{"elevator": true}'), ' ', 'recepcia')$$,
  'P0001', 'invalid respondent', 'the respondent is required'
);
select is(
  public.submit_hotel_questionnaire(encode(extensions.digest('token-ok', 'sha256'), 'hex'), tests.answers('{"elevator": true, "pharmacy_distance_m": 400}'), ' Jana ', 'recepcia'),
  2, 'valid answers are stored'
);
select is(
  (select count(*)::int from public.attribute_suggestions where questionnaire_id = '00000000-0000-4000-8000-00000000c002' and origin = 'questionnaire' and status = 'pending' and evidence_quote like 'Dotazník hotela: Jana, recepcia, %'),
  2, 'answers become pending suggestions with the respondent'
);
select throws_ok(
  $$select public.submit_hotel_questionnaire(encode(extensions.digest('token-ok', 'sha256'), 'hex'), tests.answers('{"elevator": false}'), 'Jana', 'recepcia')$$,
  'P0001', 'questionnaire unavailable', 'a questionnaire is submitted once'
);
select throws_ok(
  $$select public.submit_hotel_questionnaire(encode(extensions.digest('token-old', 'sha256'), 'hex'), tests.answers('{"elevator": true}'), 'Jana', 'recepcia')$$,
  'P0001', 'questionnaire unavailable', 'an expired link cannot be used'
);
reset role;

select throws_ok(
  $$insert into public.attribute_suggestions (hotel_id, attribute_id, value, origin)
    select '00000000-0000-4000-8000-00000000c001', id, 'true'::jsonb, 'questionnaire' from public.attributes where key = 'elevator'$$,
  '23514', null, 'questionnaire answers belong to a questionnaire'
);

select * from finish();
rollback;
