-- Phase 8: commit ownership and its audit record together. Service-role RPCs
-- are called only after authentication/editor checks in the server actions.
-- Lock hotel first everywhere so competing claim decisions serialize.
create function public.request_hotel_claim(p_hotel_id uuid, p_user_id uuid, p_automatic boolean, p_message text, p_expected_email text default '', p_expected_website text default '')
returns text language plpgsql security definer set search_path = '' as $$
declare h public.hotels; c public.hotel_claims;
begin
  select * into h from public.hotels where id = p_hotel_id for update;
  if not found or h.status <> 'published' then raise exception 'hotel not published'; end if;
  if h.claimed_by is not null then
    return case when h.claimed_by = p_user_id then 'approved' else 'taken' end;
  end if;
  if p_automatic and coalesce(h.website, '') <> p_expected_website then raise exception 'website changed'; end if;
  if p_automatic and not exists (
    select 1 from auth.users where id = p_user_id and email_confirmed_at is not null and email = p_expected_email
  ) then raise exception 'email not verified'; end if;

  select * into c from public.hotel_claims
    where hotel_id = p_hotel_id and user_id = p_user_id and status = 'pending' for update;
  if not p_automatic and c.id is not null then return 'duplicate'; end if;
  if c.id is null then
    insert into public.hotel_claims (hotel_id, user_id, method, status, message, decided_at)
      values (p_hotel_id, p_user_id,
        case when p_automatic then 'email_domain'::public.claim_method else 'phone'::public.claim_method end,
        case when p_automatic then 'approved'::public.moderation_status else 'pending'::public.moderation_status end,
        p_message, case when p_automatic then now() end);
  else
    update public.hotel_claims set status = 'approved', method = 'email_domain', decided_at = now(), message = p_message where id = c.id;
  end if;
  if p_automatic then
    update public.hotels set claimed_by = p_user_id where id = p_hotel_id;
    update public.profiles set role = 'hotelier' where user_id = p_user_id and role = 'parent';
  end if;
  return case when p_automatic then 'approved' else 'pending' end;
end $$;
revoke execute on function public.request_hotel_claim(uuid, uuid, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.request_hotel_claim(uuid, uuid, boolean, text, text, text) to service_role;

create function public.decide_hotel_claim(p_claim_id uuid, p_approve boolean, p_editor_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare c public.hotel_claims; h public.hotels; outcome text;
begin
  if not exists (select 1 from public.profiles where user_id = p_editor_id and role in ('editor', 'admin')) then
    raise exception 'editor required';
  end if;
  select * into h from public.hotels where id = (select hotel_id from public.hotel_claims where id = p_claim_id) for update;
  if not found then raise exception 'hotel not found'; end if;
  select * into c from public.hotel_claims where id = p_claim_id for update;
  if not found or c.status <> 'pending' then raise exception 'claim not pending'; end if;
  outcome := case when not p_approve then 'rejected' when h.claimed_by is not null then 'taken' else 'approved' end;
  update public.hotel_claims set status = (case when outcome = 'approved' then 'approved' else 'rejected' end)::public.moderation_status,
    decided_by = p_editor_id, decided_at = now() where id = c.id;
  if outcome = 'approved' then
    update public.hotels set claimed_by = c.user_id where id = h.id;
    update public.profiles set role = 'hotelier' where user_id = c.user_id and role = 'parent';
  end if;
  return outcome;
end $$;
revoke execute on function public.decide_hotel_claim(uuid, boolean, uuid) from public, anon, authenticated;
grant execute on function public.decide_hotel_claim(uuid, boolean, uuid) to service_role;

-- Validate even direct REST inserts before publication. A typed form alone
-- cannot enforce the shape of a proposal submitted through the public API.
create function public.decide_hotel_edit(p_id uuid, p_approve boolean, p_editor_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.hotel_edit_suggestions; a public.attributes; h public.hotels;
begin
  if not exists (select 1 from public.profiles where user_id = p_editor_id and role in ('editor', 'admin')) then
    raise exception 'editor required';
  end if;
  select * into h from public.hotels where id = (select hotel_id from public.hotel_edit_suggestions where id = p_id) for update;
  if not found then raise exception 'hotel not found'; end if;
  select * into s from public.hotel_edit_suggestions where id = p_id for update;
  if not found then raise exception 'proposal not found'; end if;
  -- An approval retry may need to finish rescoring after a transient failure.
  if s.status = 'approved' and p_approve then return s.hotel_id; end if;
  if s.status <> 'pending' then raise exception 'proposal not pending'; end if;
  if p_approve then
    if s.submitted_by is null or s.submitted_by is distinct from h.claimed_by then raise exception 'owner changed'; end if;
    select * into a from public.attributes where id = s.attribute_id;
    if not (case a.value_type
      when 'bool' then jsonb_typeof(s.proposed_value) = 'boolean'
      when 'number' then case when jsonb_typeof(s.proposed_value) = 'number' then (s.proposed_value #>> '{}')::numeric between 0 and 1.7976931348623157e308 else false end
      when 'text' then jsonb_typeof(s.proposed_value) = 'string' and char_length(s.proposed_value #>> '{}') between 1 and 300
      when 'enum' then jsonb_typeof(s.proposed_value) = 'string' and exists (
        select 1 from jsonb_array_elements(a.enum_options) o where o->>'value' = s.proposed_value #>> '{}')
      else false end) then raise exception 'invalid proposal value'; end if;
    if char_length(s.proposed_detail) > 300 or (s.evidence_url is not null and (char_length(s.evidence_url) > 500 or s.evidence_url !~ '^https?://')) then
      raise exception 'invalid proposal evidence';
    end if;
    insert into public.hotel_attributes (hotel_id, attribute_id, value, detail, source, verification, evidence_url, evidence_quote, verified_at, verified_by)
      values (s.hotel_id, s.attribute_id, s.proposed_value, s.proposed_detail, 'hotel', 'hotel_claimed', s.evidence_url, null, now(), p_editor_id)
      on conflict (hotel_id, attribute_id) do update set value = excluded.value, detail = excluded.detail, source = excluded.source,
        verification = excluded.verification, evidence_url = excluded.evidence_url, evidence_quote = null, verified_at = excluded.verified_at, verified_by = excluded.verified_by;
  end if;
  update public.hotel_edit_suggestions set status = (case when p_approve then 'approved' else 'rejected' end)::public.moderation_status,
    reviewed_by = p_editor_id, reviewed_at = now() where id = s.id;
  return s.hotel_id;
end $$;
revoke execute on function public.decide_hotel_edit(uuid, boolean, uuid) from public, anon, authenticated;
grant execute on function public.decide_hotel_edit(uuid, boolean, uuid) to service_role;
