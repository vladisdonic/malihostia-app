-- Billing (phase 5): Stripe customer mapping, pre-payment consent records and
-- renewal-reminder bookkeeping. All written by the service role only (Stripe
-- webhook, checkout route, cron); users read their state through
-- `subscriptions` and `has_premium()`.

-- ---------------------------------------------------------------------------
-- billing_customers: one Stripe customer per user, reused across checkouts
-- ---------------------------------------------------------------------------
create table public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.billing_customers enable row level security;
revoke all on public.billing_customers from anon, authenticated;

-- ---------------------------------------------------------------------------
-- premium_consents: the consumer-law consent given before payment (brief §11)
-- ---------------------------------------------------------------------------
-- Kept as evidence after account deletion (user_id is nulled, the Stripe ids
-- stay), because it documents why the 14-day withdrawal right lapsed.
create table public.premium_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  stripe_customer_id text not null,
  checkout_session_id text unique,
  terms_version text not null,
  consent_text_version text not null,
  consented_at timestamptz not null default now()
);

create index premium_consents_user_id_idx on public.premium_consents (user_id);

alter table public.premium_consents enable row level security;
revoke all on public.premium_consents from anon, authenticated;

-- ---------------------------------------------------------------------------
-- subscriptions: renewal reminder sent for which period (idempotent cron)
-- ---------------------------------------------------------------------------
alter table public.subscriptions
  add column renewal_reminder_sent_for timestamptz;

comment on column public.subscriptions.renewal_reminder_sent_for is
  'current_period_end the 7-day renewal reminder was sent for; a new period re-arms the reminder.';

create index subscriptions_renewal_idx on public.subscriptions (current_period_end)
  where status in ('active', 'trialing') and cancel_at_period_end = false;
