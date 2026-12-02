-- Parent reviews (phase 7): questions derived from attributes, invitations
-- after a booking click, review photos. Aggregation into hotel_attributes
-- and the review reward run in the server (service role) on publication.

-- ---------------------------------------------------------------------------
-- attributes.review_question: the yes/no question parents are asked
-- ---------------------------------------------------------------------------
alter table public.attributes
  add column review_question text check (char_length(review_question) <= 160);

comment on column public.attributes.review_question is
  'Question for parents in the review form (bool attributes only); null = not asked.';

-- ---------------------------------------------------------------------------
-- reviews: one review per user, hotel and stay month
-- ---------------------------------------------------------------------------
create unique index reviews_user_hotel_month_key on public.reviews (user_id, hotel_id, stay_month)
  where user_id is not null;

-- Authors may withdraw a review that nobody has published yet.
create policy "reviews_delete_own_pending" on public.reviews
for delete to authenticated
using (user_id = (select auth.uid()) and status = 'pending');

grant delete on public.reviews to authenticated;

-- ---------------------------------------------------------------------------
-- review_invitations: "Ako ste sa mali?" e-mail after a booking click
-- ---------------------------------------------------------------------------
create table public.review_invitations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  clicked_at timestamptz not null default now(),
  send_after timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, hotel_id)
);

create index review_invitations_due_idx on public.review_invitations (send_after) where sent_at is null;

alter table public.review_invitations enable row level security;

create policy "review_invitations_select_own" on public.review_invitations
for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.review_invitations from anon;
revoke insert, update, delete on public.review_invitations from authenticated;
grant select on public.review_invitations to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: review photos. Authors upload into their own folder; the URL is
-- unguessable and the photos are shown only once the review is published.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', true, 8388608, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "review_photos_insert_own_folder" on storage.objects
for insert to authenticated
with check (bucket_id = 'review-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text);

create policy "review_photos_delete_own_or_editor" on storage.objects
for delete to authenticated
using (
  bucket_id = 'review-photos'
  and ((storage.foldername(objects.name))[1] = (select auth.uid())::text or (select public.is_editor()))
);
