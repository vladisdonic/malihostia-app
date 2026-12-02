-- Import phase 2 (§C): a short questionnaire e-mailed to a hotel. The link
-- carries a random token; only its sha256 is stored. Answers become
-- attribute suggestions (origin 'questionnaire') for an editor to approve.
-- Everything goes through the service role after the server checked the
-- editor (sending) or the token (opening, submitting); editors may read.

create table public.hotel_questionnaires (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  email text not null check (char_length(email) between 3 and 200),
  -- Questions frozen when the e-mail was sent.
  attribute_ids uuid[] not null check (cardinality(attribute_ids) between 1 and 100),
  sent_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  opened_at timestamptz,
  submitted_at timestamptz,
  respondent_name text check (char_length(respondent_name) between 1 and 120),
  respondent_role text check (char_length(respondent_role) between 1 and 120),
  created_at timestamptz not null default now()
);

create index hotel_questionnaires_hotel_idx on public.hotel_questionnaires (hotel_id, sent_at desc);

alter table public.hotel_questionnaires enable row level security;
revoke all on public.hotel_questionnaires from anon, authenticated;
grant select on public.hotel_questionnaires to authenticated;
create policy "hotel_questionnaires_select_editor" on public.hotel_questionnaires
  for select to authenticated using (public.is_editor());

-- The hotel asked not to receive further questionnaires.
alter table public.hotels add column questionnaire_opt_out_at timestamptz;

alter table public.attribute_suggestions
  add column questionnaire_id uuid references public.hotel_questionnaires (id) on delete cascade,
  add constraint attribute_suggestions_questionnaire_matches_origin check ((origin = 'questionnaire') = (questionnaire_id is not null));

-- Stores the answers of one questionnaire atomically: the token must be
-- unused and valid, every answer must be one of the frozen questions with a
-- value of the attribute's type. Returns the number of stored answers.
create function public.submit_hotel_questionnaire(p_token_hash text, p_answers jsonb, p_name text, p_role text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  q public.hotel_questionnaires;
  a public.attributes;
  ans jsonb;
  v jsonb;
  d text;
  v_name text := btrim(coalesce(p_name, ''));
  v_role text := btrim(coalesce(p_role, ''));
  stored integer := 0;
begin
  select * into q from public.hotel_questionnaires where token_hash = p_token_hash for update;
  if not found or q.submitted_at is not null or q.expires_at <= now() then
    raise exception 'questionnaire unavailable';
  end if;
  if char_length(v_name) not between 1 and 120 or char_length(v_role) not between 1 and 120 then
    raise exception 'invalid respondent';
  end if;
  if jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) > cardinality(q.attribute_ids)
    or (select count(distinct x->>'attribute_id') from jsonb_array_elements(p_answers) x) <> jsonb_array_length(p_answers) then
    raise exception 'invalid answers';
  end if;

  for ans in select * from jsonb_array_elements(p_answers) loop
    select * into a from public.attributes where id::text = ans->>'attribute_id';
    if not found or not (a.id = any (q.attribute_ids)) then raise exception 'attribute not in questionnaire'; end if;
    v := ans->'value';
    d := nullif(btrim(coalesce(ans->>'detail', '')), '');
    if v is null or not (case a.value_type
      when 'bool' then jsonb_typeof(v) = 'boolean'
      when 'number' then case when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric between 0 and 100000 else false end
      when 'text' then jsonb_typeof(v) = 'string' and char_length(v #>> '{}') between 1 and 300
      when 'enum' then jsonb_typeof(v) = 'string' and exists (
        select 1 from jsonb_array_elements(a.enum_options) o where o->>'value' = v #>> '{}')
      else false end) then raise exception 'invalid answer value'; end if;
    if char_length(d) > 300 then raise exception 'invalid answer detail'; end if;

    insert into public.attribute_suggestions (hotel_id, attribute_id, value, detail, evidence_quote, origin, questionnaire_id)
    values (q.hotel_id, a.id, v, d,
      format('Dotazník hotela: %s, %s, %s', v_name, v_role, to_char(now() at time zone 'Europe/Bratislava', 'FMDD. FMMM. YYYY')),
      'questionnaire', q.id);
    stored := stored + 1;
  end loop;

  update public.hotel_questionnaires set submitted_at = now(), respondent_name = v_name, respondent_role = v_role where id = q.id;
  return stored;
end $$;
revoke execute on function public.submit_hotel_questionnaire(text, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.submit_hotel_questionnaire(text, jsonb, text, text) to service_role;
