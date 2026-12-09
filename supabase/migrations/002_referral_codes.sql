-- One unique code per referral, tied to the referrer.
create table if not exists public.referral_codes (
  code             text primary key,
  referral_id      text not null unique,
  referrer_user_id text not null,
  created_at       timestamptz not null default now()
);
alter table public.referral_codes enable row level security;

-- Show who referred alongside each decision.
alter table public.referral_credit_decisions
  add column if not exists referrer_user_id text;
