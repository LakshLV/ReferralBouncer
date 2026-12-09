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
