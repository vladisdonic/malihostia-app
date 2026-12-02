-- System tables reachable only through the service role: Stripe webhook
-- idempotency and the AI extraction pipeline (admin reviews every suggestion).

-- ---------------------------------------------------------------------------
-- stripe_webhook_events (2-phase: claim row, process, mark succeeded)
-- ---------------------------------------------------------------------------
create table public.stripe_webhook_events (
  event_id text primary key,
  type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  succeeded boolean not null default false,
  error text
);

alter table public.stripe_webhook_events enable row level security;
revoke all on public.stripe_webhook_events from anon, authenticated;

-- ---------------------------------------------------------------------------
-- AI extraction
-- ---------------------------------------------------------------------------
create table public.ai_extraction_runs (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  source_url text not null,
  -- [{ "url": "...", "status": 200, "bytes": 12345, "skipped_reason": null }]
  pages jsonb not null default '[]'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  model text,
  error text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index ai_extraction_runs_hotel_id_idx on public.ai_extraction_runs (hotel_id, created_at desc);

alter table public.ai_extraction_runs enable row level security;
revoke all on public.ai_extraction_runs from anon, authenticated;

create table public.attribute_suggestions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.ai_extraction_runs (id) on delete cascade,
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  attribute_id uuid not null references public.attributes (id) on delete cascade,
  -- null = the model found nothing explicit ("unknown"), never a guess
  value jsonb,
  detail text,
  evidence_quote text,
  source_url text,
  confidence numeric(3, 2) check (confidence between 0 and 1),
  status public.moderation_status not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index attribute_suggestions_hotel_status_idx on public.attribute_suggestions (hotel_id, status);
create index attribute_suggestions_run_id_idx on public.attribute_suggestions (run_id);

create trigger attribute_suggestions_set_updated_at
before update on public.attribute_suggestions
for each row execute function public.set_updated_at();

alter table public.attribute_suggestions enable row level security;
revoke all on public.attribute_suggestions from anon, authenticated;
