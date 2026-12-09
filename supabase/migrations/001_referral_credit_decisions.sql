create table if not exists public.referral_credit_decisions (
  referral_id text primary key,
  decision    text not null check (decision in ('credited', 'held_for_review', 'denied')),
  reason_code text not null check (reason_code in (
    'card_match', 'stripe_customer_match', 'email_match', 'device_match', 'new_payer'
  )),
  decided_at  timestamptz not null default now()
);

-- Contains fraud decisions: lock it down. The service_role key bypasses RLS.
alter table public.referral_credit_decisions enable row level security;
