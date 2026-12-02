-- Premium enforcement on the catalog: anon vs free vs premium vs editor.
begin;
select plan(32);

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

create function tests.login_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
end $$;

create function tests.logout() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

grant execute on all functions in schema tests to anon, authenticated;

-- Fixture ids, captured as postgres.
create temp table fx on commit drop as
select
  (select id from public.hotels where slug = 'hotel-zajaci-skok') as hotel_published,
  (select id from public.hotels where slug = 'hotel-gastanovy-panacik') as hotel_draft,
  (select count(*) from public.hotel_attributes ha join public.attributes a on a.id = ha.attribute_id
    join public.hotels h on h.id = ha.hotel_id where a.is_premium and h.status = 'published') as premium_published_rows,
  (select count(*) from public.hotel_attributes ha join public.attributes a on a.id = ha.attribute_id
    join public.hotels h on h.id = ha.hotel_id where not a.is_premium and h.status = 'published') as free_published_rows;
grant select on fx to anon, authenticated;

-- ---- anon -------------------------------------------------------------------
select tests.login_anon();

select is((select count(*) from public.hotels), 18::bigint, 'anon sees only the 18 published hotels');
select is((select count(*) from public.hotels where id = (select hotel_draft from fx)), 0::bigint, 'anon cannot see a draft hotel');
select is(
  (select count(*) from public.hotel_attributes ha join public.attributes a on a.id = ha.attribute_id where a.is_premium),
  0::bigint,
  'anon receives no premium attribute values'
);
select is(
  (select count(*) from public.hotel_attributes),
  (select free_published_rows from fx),
  'anon receives every free value of published hotels'
);
select throws_ok('select * from public.pricing_rules', '42501', null, 'anon cannot read pricing rules');
select throws_ok('select public.has_premium()', '42501', null, 'anon cannot call has_premium()');
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.reviews', '42501', null, 'anon cannot read the reviews table directly');
select is(
  (select count(*) from public.hotel_published_reviews((select hotel_published from fx))),
  4::bigint,
  'anon reads published reviews through hotel_published_reviews()'
);
select ok(
  (select sum(locked_count) from public.hotel_locked_counts((select hotel_published from fx))) > 0,
  'anon gets locked counts for premium parameters'
);
select is(
  (select count(*) from public.hotel_locked_counts((select hotel_draft from fx))),
  0::bigint,
  'locked counts are empty for a draft hotel'
);
select is(
  (select count(*) from public.hotel_scores where hotel_id = (select hotel_draft from fx)),
  0::bigint,
  'anon cannot see scores of a draft hotel'
);
select is(
  (select count(*) from public.hotel_scores where hotel_id = (select hotel_published from fx) and category_key is null),
  4::bigint,
  'anon sees the four band scores of a published hotel'
);
select throws_ok(
  $$insert into public.hotels (slug, name, region_id, city) select 'x', 'X', id, 'X' from public.regions limit 1$$,
  '42501', null, 'anon cannot insert hotels'
);
select tests.logout();

-- ---- free parent --------------------------------------------------------------
select tests.login_as('rodina@demo.malihostia.test');

select is(public.has_premium(), false, 'free parent has no premium');
select is(
  (select count(*) from public.hotel_attributes ha join public.attributes a on a.id = ha.attribute_id where a.is_premium),
  0::bigint,
  'free parent receives no premium attribute values'
);
select is((select count(*) from public.pricing_rules), 0::bigint, 'free parent sees no pricing rules');
select is((select count(*) from public.hotels where id = (select hotel_draft from fx)), 0::bigint, 'free parent cannot see drafts');
with u as (update public.hotels set name = 'Hack' where slug = 'hotel-zajaci-skok' returning 1)
select is(count(*), 0::bigint, 'free parent cannot update hotels (RLS matches no rows)') from u;
select throws_ok(
  $$insert into public.hotel_scores (hotel_id, age_band, score, coverage, methodology_version)
    values ((select hotel_published from fx), '0-2', 100, 1, 'x')$$,
  '42501', null, 'nobody but the service role writes hotel_scores'
);
select tests.logout();

-- ---- premium parent ----------------------------------------------------------
select tests.login_as('premium@demo.malihostia.test');

select is(public.has_premium(), true, 'premium parent has premium');
select is(
  (select count(*) from public.hotel_attributes ha join public.attributes a on a.id = ha.attribute_id where a.is_premium),
  (select premium_published_rows from fx),
  'premium parent receives all premium values of published hotels'
);
select is(
  (select count(*) from public.hotel_attributes where hotel_id = (select hotel_draft from fx)),
  0::bigint,
  'premium does not unlock draft hotels'
);
select ok((select count(*) from public.pricing_rules) > 0, 'premium parent sees pricing rules');
select is(
  (select count(*) from public.pricing_rules pr join public.hotels h on h.id = pr.hotel_id where h.status <> 'published'),
  0::bigint,
  'pricing rules are limited to published hotels'
);
select tests.logout();

-- ---- expired subscription vs active grant ----------------------------------------
insert into public.subscriptions (user_id, stripe_customer_id, stripe_subscription_id, status, price_id, current_period_end)
select id, 'cus_t', 'sub_expired', 'active', 'price_t', now() - interval '1 day'
from auth.users where email = 'rodina@demo.malihostia.test';

select tests.login_as('rodina@demo.malihostia.test');
select is(public.has_premium(), false, 'an expired subscription does not grant premium');
select tests.logout();

insert into public.premium_grants (user_id, reason, valid_until)
select id, 'review_reward', now() + interval '1 year'
from auth.users where email = 'rodina@demo.malihostia.test';

select tests.login_as('rodina@demo.malihostia.test');
select is(public.has_premium(), true, 'an active premium grant (review reward) grants premium');
select tests.logout();

-- ---- editor -------------------------------------------------------------------
select tests.login_as('editor@demo.malihostia.test');

select is((select count(*) from public.hotels), 20::bigint, 'editor sees all hotels including drafts');
select ok(
  (select count(*) from public.hotel_attributes where hotel_id = (select hotel_draft from fx)) > 0,
  'editor sees attribute values of drafts'
);
select lives_ok(
  $$update public.hotels set short_description = 'Upravené redakciou' where slug = 'hotel-zajaci-skok'$$,
  'editor can edit hotels'
);
select throws_ok('select * from public.stripe_webhook_events', '42501', null, 'editor cannot read webhook events');
select tests.logout();

-- ---- hotelier -------------------------------------------------------------------
select tests.login_as('hotelier@demo.malihostia.test');
update public.hotels set name = 'Prepísané hotelierom' where slug = 'penzion-u-ticheho-jezka';
select tests.logout();
select is(
  (select name from public.hotels where slug = 'penzion-u-ticheho-jezka'),
  'Penzión U Tichého ježka',
  'hotelier cannot edit their hotel directly'
);

select * from finish();
rollback;
