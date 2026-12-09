// Simulates Stripe sending invoice.paid: USD, 3600 cents ($36.00), for REF-00003's invited customer.
import type Stripe from "stripe";
import { loadReferrals } from "./referrals.js";
import { handleEvent } from "./webhook.js";

const event = {
  id: "evt_example_1",
  type: "invoice.paid",
  data: {
    object: {
      id: "in_example_1",
      customer: "cus_Hb3Wn8150003Tq",
      currency: "usd",
      amount_paid: 3600,
    },
  },
} as unknown as Stripe.Event;

const save = process.argv.includes("--save");
const result = await handleEvent(event, loadReferrals(), { save });
console.log(JSON.stringify(result, null, 2));
console.log(save ? "Saved to Supabase." : "Dry run (add --save to write to Supabase).");
