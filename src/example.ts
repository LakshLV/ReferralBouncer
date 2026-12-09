// Simulates Stripe sending invoice.paid: USD, 3600 cents ($36.00) for REF-00003.
// Without --save it runs offline with a stubbed code lookup; with --save it uses Supabase.
import type Stripe from "stripe";
import { loadReferrals } from "./referrals.js";
import { handleEvent } from "./webhook.js";

const save = process.argv.includes("--save");
const code = process.argv.find((a) => a.startsWith("RC-")) ?? "RC-EXAMPLE-00003";

const event = {
  id: "evt_example_1",
  type: "invoice.paid",
  data: {
    object: {
      id: "in_example_1",
      currency: "usd",
      amount_paid: 3600,
      subscription_details: { metadata: { referral_code: code } },
    },
  },
} as unknown as Stripe.Event;

const stub = async (c: string) =>
  c === code ? { code, referral_id: "REF-00003", referrer_user_id: "U-110003" } : null;

const result = await handleEvent(event, loadReferrals(), save ? { save } : { save, lookup: stub });
console.log(JSON.stringify(result, null, 2));
console.log(save ? "Saved to Supabase." : "Dry run (pass --save and a real RC- code to use Supabase).");
