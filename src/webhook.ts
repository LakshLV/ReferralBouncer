import type Stripe from "stripe";
import { classify, type Referral } from "./rules.js";
import { saveDecisions, toRow } from "./supabase.js";

export type WebhookResult =
  | { handled: false; reason: string }
  | { handled: true; row: ReturnType<typeof toRow>; invoiceId: string; amount: number; currency: string };

/**
 * Handles a Stripe `invoice.paid` event: finds the referral for the paying
 * customer, runs the rules, and upserts the decision into Supabase.
 * Safe to retry: the upsert is keyed on referral_id.
 */
export async function handleEvent(
  event: Stripe.Event,
  referrals: Referral[],
  opts: { save?: boolean } = { save: true },
): Promise<WebhookResult> {
  if (event.type !== "invoice.paid") return { handled: false, reason: `ignored ${event.type}` };

  const invoice = event.data.object as Stripe.Invoice;
  const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
  if (!customerId) return { handled: false, reason: "invoice has no customer" };
  if (invoice.amount_paid <= 0) return { handled: false, reason: "nothing paid on invoice" };

  const referral = referrals.find((r) => r.invited_stripe_customer_id === customerId);
  if (!referral) return { handled: false, reason: `no referral for customer ${customerId}` };

  const row = toRow(referral.referral_id, classify(referral), new Date().toISOString());
  if (opts.save !== false) await saveDecisions([row]);
  return {
    handled: true,
    row,
    invoiceId: invoice.id ?? "",
    amount: invoice.amount_paid,
    currency: invoice.currency,
  };
}
