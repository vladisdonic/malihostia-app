-- list_member_names() only answers for lists the caller can access.
begin;
select plan(4);

create schema tests;
grant usage on schema tests to authenticated;
create function tests.login_as(p_email text) returns void language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on all functions in schema tests to authenticated;

create temp table fx on commit drop as select id from public.saved_lists where name = 'Leto 2027';
grant select on fx to authenticated;

select ok(not has_function_privilege('anon', 'public.list_member_names(uuid)', 'execute'), 'anon cannot call list_member_names');

select tests.login_as('martin@demo.malihostia.test');
select is((select count(*) from public.list_member_names((select id from fx))), 2::bigint, 'member sees owner and members');
select is(
  (select display_name from public.list_member_names((select id from fx)) where is_owner),
  'Zuzana',
  'member sees the owner''s display name'
);
reset role;

select tests.login_as('rodina@demo.malihostia.test');
select is((select count(*) from public.list_member_names((select id from fx))), 0::bigint, 'outsider sees nothing');
reset role;

select * from finish();
rollback;
