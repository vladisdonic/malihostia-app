-- Billing tables are service-role only; Premium follows the subscription state.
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

create temp table fx on commit drop as
select
  (select id from auth.users where email = 'rodina@demo.malihostia.test') as rodina,
  (select id from auth.users where email = 'premium@demo.malihostia.test') as premium;
grant select on fx to anon, authenticated;

insert into public.billing_customers (user_id, stripe_customer_id)
select premium, 'cus_test_premium' from fx;
insert into public.premium_consents (user_id, stripe_customer_id, checkout_session_id, terms_version, consent_text_version)
select premium, 'cus_test_premium', 'cs_test_1', '2026-09-27', '2026-09-27' from fx;

-- ---- anon ------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.billing_customers', '42501', null, 'anon cannot read billing customers');
select throws_ok('select * from public.premium_consents', '42501', null, 'anon cannot read consents');
reset role;

-- ---- signed-in user ----------------------------------------------------------------
select tests.login_as('premium@demo.malihostia.test');
select throws_ok('select * from public.billing_customers', '42501', null, 'users cannot read the customer mapping');
select throws_ok('select * from public.premium_consents', '42501', null, 'users cannot read consent records');
select throws_ok(
  $$insert into public.billing_customers (user_id, stripe_customer_id) values (auth.uid(), 'cus_forged')$$,
  '42501', null, 'users cannot map themselves to a customer'
);
select throws_ok(
  $$update public.subscriptions set renewal_reminder_sent_for = now()$$,
  '42501', null, 'users cannot touch reminder bookkeeping'
);
select throws_ok(
  $$insert into public.subscriptions (user_id, stripe_customer_id, stripe_subscription_id, status, price_id, current_period_end)
    values (auth.uid(), 'cus_x', 'sub_forged', 'active', 'price_x', now() + interval '1 year')$$,
  '42501', null, 'users cannot grant themselves a subscription'
);
select ok(public.has_premium(), 'active subscription = Premium');
select tests.logout();

-- ---- Premium follows the subscription state ------------------------------------------
update public.subscriptions set status = 'past_due' where user_id = (select premium from fx);
select tests.login_as('premium@demo.malihostia.test');
select ok(not public.has_premium(), 'past_due is not Premium');
select tests.logout();

update public.subscriptions set status = 'active', current_period_end = now() - interval '1 minute'
where user_id = (select premium from fx);
select tests.login_as('premium@demo.malihostia.test');
select ok(not public.has_premium(), 'an ended period is not Premium');
select tests.logout();

update public.subscriptions set current_period_end = now() + interval '1 year', cancel_at_period_end = true
where user_id = (select premium from fx);
select tests.login_as('premium@demo.malihostia.test');
select ok(public.has_premium(), 'cancelled at period end stays Premium until then');
select tests.logout();

-- ---- consent evidence survives account deletion -----------------------------------------
delete from auth.users where id = (select premium from fx);
select is(
  (select count(*)::int from public.premium_consents where checkout_session_id = 'cs_test_1' and user_id is null),
  1,
  'consent record is kept (anonymised) after account deletion'
);

select * from finish();
rollback;
