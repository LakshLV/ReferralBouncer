# Prompts used to build ReferralBouncer

The exact prompts given, in order.

## 1. Repo setup

```text
Set up a typescript repo for this project heres the link https://github.com/LakshLV/ReferralBouncer.git
```

## 2. Confirm first commit and push

```text
Yes
```

## 3. Rules list

```text
Create a rules list that classifies if credit should be given to a new user. Use the notion referral credit export, aug-oct 2026.csv file and the following rules.
It should be denied if:
A user has the same referrer user ID and invited ID
A user has the same card fingerprint
A user has the same invited stripe customer ID and referrer customer ID
A user has the same invited billing email and referrer email
It should be on hold if:
A user has the same device ID and none of the above

If a user has a card match but also the same device ID/a shared domain, card match takes priority and it should be rejected.
Everything else can be accepted.

Once done push the rules list to github
```

```text
Also output an example of each rule in each section, denied, hold, safe
```

## 4. README with examples, drop the user ID rule

```text
copy the referral_id it prints for each rule like DENY_SAME_CARD and HOLD_SAME_DEVICE, and paste those under each rule in a README.md.Then push, you can also remove the same referrer and invited user ID as that isn't a possibility
```

## 5. Supabase connection

```text
Can you connect this repo to my supabase project, what do you need to do that
```

```text
dones i've added a .env The referral_credit_decisions table stores one row per referral, so 1,600 rows in total. Each row holds the referral_id (the unique key), the decision (credited, held_for_review or denied), and the one reason_code, like card_match or new_payer. A decided_at timestamp is handy too, and it never stores the confirmed self-invite label.
```

```text
Failed to run sql query: ERROR:  42601: syntax error at or near "supabase"
LINE 1: supabase/migrations/001_referral_credit_decisions.sql
```

## 6. Rule priority check

```text
Just making sure: Invited_card_fingerprint, referrer_card_fingerprint, Read those and check if they match, if they do deny and move on(highest priority). This is followed by referrer_stripe_customer_id and invited_stripe_customer_id, then followed by referrer_email and invited_billing_email. Finally for hold referrer_device_id and invited_device_id. Everything else can be accepted but make sure those are the order of priority
```

## 7. invoice.paid webhook

```text
When an invoice.paid comes through we want to call our decision making script to make a decision, send it to our supabase credit decision table. For this example we have the currency in usd and the amount as 3600 cents. once done push to github
```

## 8. History rewrite, referral codes, referrer_user_id

```text
Yes rewrite the history. each referral should get a unique code saved in Supabase with the referrer's id, and the invoice's referral metadata ties back to it. Two more things your row should show: referrer_user_id alongside referral_id. The extra file was for you to see what an invoice.paid looks like and the information it has, although we already specified the important information being whatever is needed to make the decision.
```

## 9. Invited side from the live invoice

```text
Find where the invited payer's card fingerprint (charge.payment_method_details.card.fingerprint), billing email (charge.billing_details.email) and customer ID sit in the event, and have handleEvent fill the invited side of the Referral with those values.
I would open one captured invoice.paid payload, write down the exact path to the card fingerprint, billing email and customer ID, and put that list at the top of src/webhook.ts before I change handleEvent. Right now a new payer can't be checked since it makes a decision using the old csv
```

## 10. PostHog funnel

```text
Let's build a funnel using posthog to count which referrals ended up as paying users or just invites. In the referral event schema I just added, you can see 4 events(funnel steps) a person is invited if they reached step one, but if they reach invoice paid they are a paid user. The referral data should come from the export file(notion referral credit export aug-oct 2026) and the decision information comes from the supabase table. Hand back the link to the finished funnel view, don't guess a URL, tell me if you cant produce one.
```

```text
done
```

## 11. Schema conflicts resolved

```text
Map card_match to DENY_SAME_CARD, stripe_customer_match to DENY_SAME_STRIPE_CUSTOMER, email_match to DENY_SAME_BILLING_EMAIL, and device_match to HOLD_SAME_SIGNUP_IP. Keep device_match as a hold, not a deny. Don't change the Supabase table, only map the codes when you send credit_decided. new_payer: it maps to CREDIT_NO_LINK, since the referred person is a plain new customer with no link to the referrer. CREDIT_SAME_DOMAIN_TEAMMATE is the credited case where invitee and referrer share an email domain but nothing else links them. Your rules never separate that case, so tell Claude to use CREDIT_NO_LINK for all your new_payer rows.
2. Row count: tell it to run the funnel on the 40 rows, since the 40 are all you have. Then the README should say 40 referrals, not 1,600.
3. decided_at: tell it to use each referral's own credited_at date from the export as the credit_decided timestamp, keep the decision and reason code from Supabase, and not use today's date, because the schema wants August to October 2026 dates.
```

## 12. Maya's referral page on Vercel

```text
I've attached a referral credit export, we want to build a referral page for a specific customer(REF-01604 on referral credit export 1-15 November 2026.csv) and deploy it on vercel. Here we can see the invited link, the payment, and whether credit was recieved or not. All in all, on the page, there is a unique link for Mayas invite, a stripe sandbox test mode checkout, and the credit decision shown on the page and saved in supabase. Keep this page as simplistic as possible. I want the page live so I can run it and then open Maya's invite link and pay as her friend's new workspace. Once done, update prompt.md and push to github
```
