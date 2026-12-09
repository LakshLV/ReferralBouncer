// Simulates Stripe sending invoice.paid (USD, 3600 cents = $36.00) for REF-00003.
// Without --save: offline, stubbed code lookup + charge. With --save: real Supabase lookup/write
// (needs a real code: npm run example -- --save RC-XXXXX-XXXXX), clean scenario only.
import type Stripe from "stripe";
import { loadReferrals } from "./referrals.js";
import { handleEvent } from "./webhook.js";

const save = process.argv.includes("--save");
const code = process.argv.find((a) => a.startsWith("RC-")) ?? "RC-EXAMPLE-00003";
const referrals = loadReferrals();
const ref = referrals.find((r) => r.referral_id === "REF-00003")!;

const event = {
  id: "evt_example_1",
  type: "invoice.paid",
  data: {
    object: {
      id: "in_example_1",
      customer: "cus_NewPayer0003",
      charge: "ch_example_1",
      currency: "usd",
      amount_paid: 3600,
      subscription_details: { metadata: { referral_code: code } },
    },
  },
} as unknown as Stripe.Event;

const charge = (fingerprint: string) => async () => ({
  customer: "cus_NewPayer0003",
  billing_details: { email: "new.payer@example.com" },
  payment_method_details: { card: { fingerprint } },
});
const stub = async (c: string) =>
  c === code ? { code, referral_id: "REF-00003", referrer_user_id: ref.referrer_user_id } : null;

const scenarios = [
  { name: "new payer, different card", getCharge: charge("Fp_brand_new_card") },
  { name: "new payer reuses the referrer's card", getCharge: charge(ref.referrer_card_fingerprint) },
];
for (const sc of save ? scenarios.slice(0, 1) : scenarios) {
  const r = await handleEvent(event, referrals, { save, getCharge: sc.getCharge, ...(save ? {} : { lookup: stub }) });
  console.log(`${sc.name}:`, r.handled ? `${r.row.decision} (${r.row.reason_code})` : r.reason);
}
if (save) console.log("Saved to Supabase.");
