-- Reviews: one per stay month, withdraw only while pending, private
-- invitations, photos only in the author's own folder.
begin;
select plan(10);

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
  (select id from auth.users where email = 'rodina@demo.malihostia.test') as rodina,
  (select id from auth.users where email = 'premium@demo.malihostia.test') as other;
grant select on fx to anon, authenticated;

insert into public.review_invitations (user_id, hotel_id, send_after)
select rodina, hotel, now() from fx union all select other, hotel, now() from fx;

select tests.login_as('rodina@demo.malihostia.test');
select lives_ok(
  $$insert into public.reviews (user_id, hotel_id, stay_month, kids_ages, answers, rating) select auth.uid(), hotel, '2026-07-01', '{1,4}', '{"crib_free": true}', 5 from fx$$,
  'a parent submits a review'
);
select throws_ok(
  $$insert into public.reviews (user_id, hotel_id, stay_month, rating) select auth.uid(), hotel, '2026-07-01', 4 from fx$$,
  '23505', null, 'one review per hotel and stay month'
);
select is((select status::text from public.reviews where user_id = auth.uid() and stay_month = '2026-07-01'), 'pending', 'new reviews wait for moderation');
select is((select count(*)::int from public.review_invitations), 1, 'users see only their own invitations');
select throws_ok(
  $$insert into public.review_invitations (user_id, hotel_id, send_after) select auth.uid(), hotel, now() from fx$$,
  '42501', null, 'users cannot schedule invitations'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner) values ('review-photos', auth.uid()::text || '/a.webp', auth.uid())$$,
  'photos go to the author''s own folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner) select 'review-photos', other::text || '/b.webp', auth.uid() from fx$$,
  '42501', null, 'not into someone else''s folder'
);
with d as (delete from public.reviews where user_id = auth.uid() and stay_month = '2026-07-01' returning 1)
select is((select count(*)::int from d), 1, 'a pending review can be withdrawn');
select tests.logout();

-- Published reviews stay.
insert into public.reviews (user_id, hotel_id, stay_month, rating, status, published_at)
select rodina, hotel, '2026-06-01', 4, 'published', now() from fx;
select tests.login_as('rodina@demo.malihostia.test');
with d as (delete from public.reviews where user_id = auth.uid() and stay_month = '2026-06-01' returning 1)
select is((select count(*)::int from d), 0, 'a published review cannot be deleted by its author');
select tests.logout();

select ok((select count(*) = 16 from public.attributes where review_question is not null), 'sixteen attributes carry a parent question');

select * from finish();
rollback;
