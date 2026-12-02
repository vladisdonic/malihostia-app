-- Baseline guarantees that must hold for every table and definer function.
begin;
select plan(9);

select is(
  (select array_agg(c.relname order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null,
  'every public table has row level security enabled'
);

select ok(not has_function_privilege('anon', 'public.has_premium()', 'execute'), 'anon cannot execute has_premium()');
select ok(not has_function_privilege('anon', 'public.is_editor()', 'execute'), 'anon cannot execute is_editor()');
select ok(has_function_privilege('authenticated', 'public.has_premium()', 'execute'), 'authenticated can execute has_premium()');
select ok(not has_function_privilege('anon', 'public.can_access_list(uuid)', 'execute'), 'anon cannot execute can_access_list()');
select ok(not has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'), 'nobody calls handle_new_user() directly');

-- Service-role-only tables are closed to both client roles.
select ok(
  not has_table_privilege('authenticated', 'public.stripe_webhook_events', 'select')
  and not has_table_privilege('anon', 'public.stripe_webhook_events', 'select'),
  'stripe_webhook_events is service-role only'
);
select ok(
  not has_table_privilege('authenticated', 'public.hotel_events', 'insert')
  and not has_table_privilege('anon', 'public.ai_extraction_runs', 'select')
  and not has_table_privilege('anon', 'public.attribute_suggestions', 'select')
  and not has_table_privilege('authenticated', 'public.ai_extraction_runs', 'insert')
  and not has_table_privilege('authenticated', 'public.attribute_suggestions', 'insert'),
  -- Editors read AI runs and decide suggestions through RLS (06_admin.test.sql).
  'analytics and AI tables: no anon access, only the service role writes'
);

-- Every SECURITY DEFINER function pins its search_path.
select is(
  (select array_agg(p.proname::text order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null,
  'security definer functions set search_path'
);

select * from finish();
rollback;
