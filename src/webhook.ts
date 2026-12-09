import type Stripe from "stripe";
import { classify, type Referral } from "./rules.js";
import { lookupCode, saveDecisions, toRow, type CodeRecord } from "./supabase.js";

export type WebhookResult =
  | { handled: false; reason: string }
  | { handled: true; row: ReturnType<typeof toRow>; invoiceId: string; amount: number; currency: string };

interface Options {
  save?: boolean;
  lookup?: (code: string) => Promise<CodeRecord | null>;
}

/**
 * Handles a Stripe `invoice.paid` event. The invoice's subscription metadata
 * carries `referral_code`, which ties back to the referral_codes table (and so
 * to the referral and referrer). The rules then decide, and the decision is
 * upserted into Supabase. Safe to retry: the upsert is keyed on referral_id.
 */
export async function handleEvent(
  event: Stripe.Event,
  referrals: Referral[],
  { save = true, lookup = lookupCode }: Options = {},
): Promise<WebhookResult> {
  if (event.type !== "invoice.paid") return { handled: false, reason: `ignored ${event.type}` };

  const invoice = event.data.object as Stripe.Invoice;
  if (invoice.amount_paid <= 0) return { handled: false, reason: "nothing paid on invoice" };

  // Metadata lives at subscription_details (API 2024-06-20) or parent.subscription_details (newer).
  const loose = invoice as unknown as {
    subscription_details?: { metadata?: Record<string, string> | null };
    parent?: { subscription_details?: { metadata?: Record<string, string> | null } } | null;
  };
  const meta: Record<string, string> =
    loose.subscription_details?.metadata ??
    loose.parent?.subscription_details?.metadata ??
    invoice.metadata ??
    {};
  const code = meta.referral_code;
  if (!code) return { handled: false, reason: "invoice has no referral_code metadata" };

  const record = await lookup(code);
  if (!record) return { handled: false, reason: `unknown referral code ${code}` };
  if (meta.referrer_user_id && meta.referrer_user_id !== record.referrer_user_id)
    return { handled: false, reason: "metadata referrer does not match the code's referrer" };

  const referral = referrals.find((r) => r.referral_id === record.referral_id);
  if (!referral) return { handled: false, reason: `no referral data for ${record.referral_id}` };

  const row = toRow(
    referral.referral_id,
    record.referrer_user_id,
    classify(referral),
    new Date().toISOString(),
  );
  if (save) await saveDecisions([row]);
  return {
    handled: true,
    row,
    invoiceId: invoice.id ?? "",
    amount: invoice.amount_paid,
    currency: invoice.currency,
  };
}
