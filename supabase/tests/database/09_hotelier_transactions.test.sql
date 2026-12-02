begin;
select no_plan();
create temp table claim_fx as select
  (select id from public.hotels where slug = 'hotel-zajaci-skok') hotel,
  (select id from auth.users where email = 'rodina@demo.malihostia.test') parent,
  (select id from auth.users where email = 'martin@demo.malihostia.test') rival,
  (select id from auth.users where email = 'editor@demo.malihostia.test') editor,
  (select id from public.attributes where key = 'crib_free') attr;
delete from public.hotel_claims where hotel_id = (select hotel from claim_fx);
update public.hotels set claimed_by = null where id = (select hotel from claim_fx);
update public.profiles set role = 'parent' where user_id in (select parent from claim_fx union select rival from claim_fx);

select ok(not has_function_privilege('authenticated', 'public.request_hotel_claim(uuid,uuid,boolean,text,text,text)', 'execute'), 'clients cannot invoke automatic claims');
select ok(not has_function_privilege('anon', 'public.decide_hotel_claim(uuid,boolean,uuid)', 'execute'), 'anonymous callers cannot decide claims');
select ok(not has_function_privilege('authenticated', 'public.decide_hotel_edit(uuid,boolean,uuid)', 'execute'), 'clients cannot publish proposals');
select ok(has_function_privilege('service_role', 'public.request_hotel_claim(uuid,uuid,boolean,text,text,text)', 'execute'), 'server can request claims');

select throws_ok($$select public.request_hotel_claim(hotel,parent,true,repeat('x',501),(select email from auth.users where id=claim_fx.parent),(select coalesce(website,'') from public.hotels where id=claim_fx.hotel)) from claim_fx$$, '23514', null, 'invalid audit record aborts automatic claim');
select is((select claimed_by from public.hotels where id = (select hotel from claim_fx)), null::uuid, 'failed claim does not leave an owner');
select is((select role::text from public.profiles where user_id = (select parent from claim_fx)), 'parent', 'failed claim does not change role');
select is((select count(*)::int from public.hotel_claims where hotel_id = (select hotel from claim_fx)), 0, 'failed claim leaves no audit record');

update auth.users set email_confirmed_at = null where id = (select parent from claim_fx);
select throws_ok($$select public.request_hotel_claim(hotel,parent,true,null,(select email from auth.users where id=claim_fx.parent),(select coalesce(website,'') from public.hotels where id=claim_fx.hotel)) from claim_fx$$, 'P0001', 'email not verified', 'unverified address cannot automatically claim');
update auth.users set email_confirmed_at = now() where id = (select parent from claim_fx);
select is((select public.request_hotel_claim(hotel,parent,false,'call me') from claim_fx), 'pending', 'manual request is pending');
select is((select public.request_hotel_claim(hotel,parent,false,'call again') from claim_fx), 'duplicate', 'manual retry is deduplicated');
select is((select public.request_hotel_claim(hotel,rival,false,'rival') from claim_fx), 'pending', 'another user may request verification');
select is((select public.request_hotel_claim(hotel,parent,true,null,(select email from auth.users where id=claim_fx.parent),(select coalesce(website,'') from public.hotels where id=claim_fx.hotel)) from claim_fx), 'approved', 'verified automatic claim upgrades own pending request');
select is((select claimed_by from public.hotels where id = (select hotel from claim_fx)), (select parent from claim_fx), 'ownership matches approved claim');
select is((select role::text from public.profiles where user_id = (select parent from claim_fx)), 'hotelier', 'owner role is assigned');
select is((select count(*)::int from public.hotel_claims where hotel_id = (select hotel from claim_fx) and user_id = (select parent from claim_fx)), 1, 'upgrade does not leave an extra pending request');
select throws_ok($$select public.decide_hotel_claim(c.id,true,f.parent) from public.hotel_claims c, claim_fx f where c.hotel_id=f.hotel and c.user_id=f.rival$$, 'P0001', 'editor required', 'parent cannot act as an editor');
select is((select public.decide_hotel_claim(c.id,true,f.editor) from public.hotel_claims c, claim_fx f where c.hotel_id=f.hotel and c.user_id=f.rival), 'taken', 'competing manual claim cannot steal ownership');
select is((select claimed_by from public.hotels where id = (select hotel from claim_fx)), (select parent from claim_fx), 'competing claim preserves owner');

-- A rejected automatic/manual conflict can be followed by a new request.
delete from public.hotel_claims where hotel_id = (select hotel from claim_fx);
update public.hotels set claimed_by = null where id = (select hotel from claim_fx);
select public.request_hotel_claim(hotel,parent,false,'manual') from claim_fx;
select is((select public.decide_hotel_claim(c.id,true,f.editor) from public.hotel_claims c, claim_fx f where c.hotel_id=f.hotel), 'approved', 'editor can approve manual claim');

-- Direct REST proposals still need typed validation when an editor approves.
create temp table proposal_fx (id uuid);
with inserted as (
  insert into public.hotel_edit_suggestions (hotel_id,attribute_id,proposed_value,submitted_by)
    select hotel,attr,'{"injected":true}'::jsonb,parent from claim_fx returning id
) insert into proposal_fx select id from inserted;
select throws_ok($$select public.decide_hotel_edit(p.id,true,f.editor) from proposal_fx p,claim_fx f$$, 'P0001', 'invalid proposal value', 'object cannot be published as a boolean');
select is((select status::text from public.hotel_edit_suggestions where id=(select id from proposal_fx)), 'pending', 'failed publication preserves pending state');
update public.hotel_edit_suggestions set proposed_value='true'::jsonb where id=(select id from proposal_fx);
select lives_ok($$select public.decide_hotel_edit(p.id,true,f.editor) from proposal_fx p,claim_fx f$$, 'valid value publishes');
select results_eq($$select value,source::text,verification::text from public.hotel_attributes where hotel_id=(select hotel from claim_fx) and attribute_id=(select attr from claim_fx)$$, $$values ('true'::jsonb,'hotel','hotel_claimed')$$, 'published value carries hotel provenance');
select lives_ok($$select public.decide_hotel_edit(p.id,true,f.editor) from proposal_fx p,claim_fx f$$, 'approval retry is idempotent for rescoring');
select throws_ok($$select public.decide_hotel_edit(p.id,false,f.editor) from proposal_fx p,claim_fx f$$, 'P0001', 'proposal not pending', 'stale rejection cannot reverse approved proposal');
select * from finish();
rollback;
