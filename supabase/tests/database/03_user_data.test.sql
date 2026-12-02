-- Owner-scoped user data: family, lists and sharing, reviews, profile roles,
-- hotelier claims and suggestions.
begin;
select plan(29);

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
  (select id from auth.users where email = 'rodina@demo.malihostia.test') as rodina,
  (select id from auth.users where email = 'premium@demo.malihostia.test') as premium,
  (select id from public.saved_lists where name = 'Leto 2027') as shared_list,
  (select id from public.hotels where slug = 'hotel-zajaci-skok') as hotel,
  (select id from public.hotels where slug = 'penzion-u-ticheho-jezka') as claimed_hotel,
  (select id from public.hotels where slug = 'hotel-bocian-na-komine') as other_hotel,
  (select id from public.attributes where key = 'blackout') as attr;
grant select on fx to anon, authenticated;

-- ---- free parent: family and profile --------------------------------------------
select tests.login_as('rodina@demo.malihostia.test');

select is((select count(*) from public.children), 2::bigint, 'parent sees only their own two children');
select is((select count(*) from public.profiles), 1::bigint, 'parent sees only their own profile');
select lives_ok(
  $$update public.profiles set display_name = 'Nové meno' where user_id = (select rodina from fx)$$,
  'parent can rename themselves'
);
select throws_ok(
  $$update public.profiles set role = 'admin' where user_id = (select rodina from fx)$$,
  '42501', null, 'parent cannot change their role'
);
select lives_ok(
  $$insert into public.children (user_id, birth_year, birth_month) values ((select rodina from fx), 2020, 1)$$,
  'parent can add a child'
);
select throws_ok(
  $$insert into public.children (user_id, birth_year, birth_month) values ((select premium from fx), 2020, 1)$$,
  '42501', null, 'parent cannot add a child to another family'
);
select is((select count(*) from public.subscriptions), 0::bigint, 'parent cannot see other subscriptions');
select is((select count(*) from public.saved_lists), 1::bigint, 'parent sees only their own list');
select lives_ok(
  $$with l as (insert into public.saved_lists (owner_id, name) values ((select rodina from fx), 'Nový') returning id) select id from l$$,
  'owner can insert a list and read it back (INSERT ... RETURNING)'
);
select is(
  (select count(*) from public.saved_list_items where list_id = (select shared_list from fx)),
  0::bigint,
  'parent cannot read items of a list they are not a member of'
);

-- reviews
select lives_ok(
  $$insert into public.reviews (user_id, hotel_id, author_name, stay_month, rating, text)
    values ((select rodina from fx), (select hotel from fx), 'Rodina', '2026-08-01', 5, 'Test')$$,
  'parent can submit a review (pending by default)'
);
select is(
  (select status::text from public.reviews where user_id = (select rodina from fx)),
  'pending',
  'a new review is pending'
);
select throws_ok(
  $$insert into public.reviews (user_id, hotel_id, stay_month, rating, status)
    values ((select rodina from fx), (select hotel from fx), '2026-08-01', 5, 'published')$$,
  '42501', null, 'parent cannot self-publish a review'
);
select throws_ok(
  $$insert into public.reviews (user_id, hotel_id, stay_month, rating)
    values ((select premium from fx), (select hotel from fx), '2026-08-01', 1)$$,
  '42501', null, 'parent cannot post a review as someone else'
);
with u as (update public.reviews set text = 'upravené' where user_id <> (select rodina from fx) returning 1)
select is(count(*), 0::bigint, 'parent cannot edit other reviews') from u;

-- data report
select lives_ok(
  $$insert into public.data_reports (hotel_id, attribute_id, user_id, message)
    values ((select hotel from fx), (select attr from fx), (select rodina from fx), 'Rolety nefungujú')$$,
  'parent can report inaccurate data'
);
select tests.logout();

-- ---- shared list: owner and partner ------------------------------------------------
select tests.login_as('martin@demo.malihostia.test');

select is((select count(*) from public.saved_lists), 1::bigint, 'partner sees the list shared with them');
select is(
  (select count(*) from public.saved_list_items where list_id = (select shared_list from fx)),
  3::bigint,
  'partner sees all three hotels in the shared list'
);
select lives_ok(
  $$insert into public.saved_list_items (list_id, hotel_id, added_by)
    values ((select shared_list from fx), (select other_hotel from fx), auth.uid())$$,
  'partner can add a hotel to the shared list'
);
select lives_ok(
  $$insert into public.saved_list_item_votes (item_id, user_id)
    select id, auth.uid() from public.saved_list_items
    where list_id = (select shared_list from fx) and hotel_id = (select other_hotel from fx)$$,
  'partner can give a thumbs up'
);
with d as (delete from public.saved_lists where id = (select shared_list from fx) returning 1)
select is(count(*), 0::bigint, 'partner cannot delete the owner''s list') from d;
select throws_ok(
  $$insert into public.saved_list_members (list_id, user_id) values ((select shared_list from fx), auth.uid())$$,
  '42501', null, 'partner cannot invite members'
);
select tests.logout();

select tests.login_as('premium@demo.malihostia.test');
select is((select count(*) from public.saved_lists), 2::bigint, 'owner sees both of their lists');
select is(
  (select count(*) from public.saved_list_item_votes v join public.saved_list_items i on i.id = v.item_id
   where i.list_id = (select shared_list from fx)),
  2::bigint,
  'owner sees the partner''s votes'
);
select tests.logout();

-- ---- hotelier -----------------------------------------------------------------------
select tests.login_as('hotelier@demo.malihostia.test');

select lives_ok(
  $$insert into public.hotel_edit_suggestions (hotel_id, attribute_id, proposed_value, submitted_by)
    values ((select claimed_hotel from fx), (select attr from fx), 'true'::jsonb, auth.uid())$$,
  'hotelier can suggest an edit for their own hotel'
);
select throws_ok(
  $$insert into public.hotel_edit_suggestions (hotel_id, attribute_id, proposed_value, submitted_by)
    values ((select other_hotel from fx), (select attr from fx), 'true'::jsonb, auth.uid())$$,
  '42501', null, 'hotelier cannot suggest edits for another hotel'
);
with u as (update public.hotel_attributes set value = 'true'::jsonb where hotel_id = (select claimed_hotel from fx) returning 1)
select is(count(*), 0::bigint, 'hotelier cannot write hotel attributes directly') from u;
select tests.logout();

select is(
  (select count(*) from public.children where user_id = (select rodina from fx)),
  3::bigint,
  'sanity: the free parent now has three children'
);

-- ---- account deletion (GDPR) ----------------------------------------------------------
create temp table lucia_reviews on commit drop as
select r.id from public.reviews r join auth.users u on u.id = r.user_id where u.email = 'lucia@demo.malihostia.test';
delete from auth.users where email = 'lucia@demo.malihostia.test';
select is(
  (select count(*) from public.reviews r join lucia_reviews l on l.id = r.id where r.user_id is null and r.author_name is null),
  (select count(*) from lucia_reviews),
  'deleting an account keeps its reviews but anonymises them'
);

select * from finish();
rollback;
