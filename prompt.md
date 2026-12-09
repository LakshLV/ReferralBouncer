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
