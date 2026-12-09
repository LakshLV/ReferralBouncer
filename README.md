# ReferralBouncer

Classifies Notion referral credits as `denied`, `hold` or `accepted`. Rules live in `src/rules.ts` and are checked in order; the first match wins, so a card match beats a device/domain match.

Run against the export: `npm run build && node dist/index.js`

## Denied

- **DENY_SAME_CARD** – referrer and invited share a card fingerprint
  - REF-00004
- **DENY_SAME_STRIPE_CUSTOMER** – referrer and invited share a Stripe customer ID
  - REF-00008
- **DENY_SAME_EMAIL** – invited billing email equals referrer email
  - REF-00012

## Hold

- **HOLD_SAME_DEVICE** – referrer and invited share a device ID, and no deny rule matched
  - REF-00016

## Accepted

- **ACCEPT_DEFAULT** – no rule matched
  - REF-00001

## Priority

REF-00020 matches the card, Stripe customer, email and device rules; it is denied.

## Supabase

1. Run `supabase/migrations/001_referral_credit_decisions.sql` in the Supabase SQL editor.
2. Copy `.env.example` to `.env` and fill in `SUPABASE_URL` and the `service_role` `SUPABASE_KEY`.
3. `npm run build && npm run sync` upserts one row per referral (keyed on `referral_id`).

Mapping: accepted → `credited`, hold → `held_for_review`, denied → `denied`.
Reason codes: `card_match`, `stripe_customer_match`, `email_match`, `device_match`, `new_payer`.
The `confirmed_self_invite` label is never stored.

## Referral codes and the Stripe `invoice.paid` webhook

1. Run `supabase/migrations/002_referral_codes.sql` in the SQL editor (adds `referral_codes` and a `referrer_user_id` column on the decisions table).
2. `npm run codes` gives every referral a unique code (e.g. `RC-7K3QX-M9TD2`) stored with its `referral_id` and `referrer_user_id`. Re-running keeps existing codes.
3. Put the code in the subscription metadata as `referral_code`. It arrives on the invoice at `subscription_details.metadata.referral_code`.
4. `npm run server` starts `POST /webhook` (port 3000). It verifies the Stripe signature (`STRIPE_WEBHOOK_SECRET`), looks up the code, runs the rules and upserts `referral_id`, `referrer_user_id`, `decision`, `reason_code` and `decided_at` into `referral_credit_decisions`.

Ignored: other event types, zero-amount invoices, missing or unknown codes, and a `referrer_user_id` in the metadata that doesn't match the code's referrer. Retries are safe (upsert on `referral_id`).

`npm run example` simulates an `invoice.paid` for USD 3600 cents ($36.00) for REF-00003 and prints the decision (`credited` / `new_payer`).
