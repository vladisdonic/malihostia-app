-- Admin tables: editors only; audit trail cannot be forged; photo bucket.
begin;
select plan(14);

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
  (select id from public.hotels where slug = 'hotel-zajaci-skok') as hotel,
  (select id from public.attributes where key = 'kids_pool') as attr,
  (select id from auth.users where email = 'editor@demo.malihostia.test') as editor,
  (select id from auth.users where email = 'rodina@demo.malihostia.test') as parent,
  gen_random_uuid() as run;
grant select on fx to anon, authenticated;

insert into public.ai_extraction_runs (id, hotel_id, source_url, status) select run, hotel, 'https://example.sk', 'succeeded' from fx;
insert into public.attribute_suggestions (run_id, hotel_id, attribute_id, value, evidence_quote, source_url, confidence)
select run, hotel, attr, 'true'::jsonb, 'detský bazén', 'https://example.sk', 0.9 from fx;
insert into public.pricing_rule_suggestions (run_id, hotel_id, rule, evidence_quote, source_url)
select run, hotel, '{"room_type":"Izba","base_price_2_adults_night":99}'::jsonb, '99 €', 'https://example.sk' from fx;

-- ---- parent ---------------------------------------------------------------------
select tests.login_as('rodina@demo.malihostia.test');
select is((select count(*)::int from public.ai_extraction_runs), 0, 'parents see no extraction runs');
select is((select count(*)::int from public.attribute_suggestions), 0, 'parents see no suggestions');
select is((select count(*)::int from public.pricing_rule_suggestions), 0, 'parents see no price suggestions');
select throws_ok(
  $$insert into public.methodology_changes (attribute_id, before, after, changed_by) select attr, '{}', '{}', auth.uid() from fx$$,
  '42501', null, 'parents cannot record methodology changes'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner) values ('hotel-photos', 'x/parent.jpg', auth.uid())$$,
  '42501', null, 'parents cannot upload hotel photos'
);
select tests.logout();

-- ---- editor ----------------------------------------------------------------------
select tests.login_as('editor@demo.malihostia.test');
select is((select count(*)::int from public.attribute_suggestions), 1, 'editors see suggestions');
select is((select count(*)::int from public.pricing_rule_suggestions), 1, 'editors see price suggestions');
with u as (update public.attribute_suggestions set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now() returning 1)
select is((select count(*)::int from u), 1, 'editors decide suggestions');
select throws_ok(
  $$update public.attribute_suggestions set evidence_quote = 'forged'$$,
  '42501', null, 'editors cannot rewrite the evidence'
);
select lives_ok(
  $$insert into public.methodology_changes (attribute_id, before, after, changed_by) select attr, '{"weights":{}}', '{"weights":{}}', auth.uid() from fx$$,
  'editors record their own methodology change'
);
select throws_ok(
  $$insert into public.methodology_changes (attribute_id, before, after, changed_by) select attr, '{}', '{}', parent from fx$$,
  '42501', null, 'editors cannot attribute a change to someone else'
);
select throws_ok($$delete from public.methodology_changes$$, '42501', null, 'the audit trail is append-only');
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner) values ('hotel-photos', 'x/editor.jpg', auth.uid())$$,
  'editors upload hotel photos'
);
select tests.logout();

select ok((select public from storage.buckets where id = 'hotel-photos'), 'photo bucket is publicly readable');

select * from finish();
rollback;
