/**
 * WHERE THE INVITED PAYER'S DATA SITS (from a captured invoice.paid delivery).
 *
 * The capture has two roots: `event` (what Stripe POSTs to the webhook) and
 * `charge` (a separate object; the event only holds its ID, so we retrieve it).
 *
 *   Referral field               Path in the capture
 *   ---------------------------  ------------------------------------------------
 *   invited_card_fingerprint     charge.payment_method_details.card.fingerprint
 *   invited_billing_email        charge.billing_details.email
 *   invited_stripe_customer_id   event.data.object.customer   (charge.customer is the same value)
 *
 * Needed to fetch the charge:    event.data.object.charge     (charge ID, e.g. "ch_...")
 * Referral metadata:             event.data.object.subscription_details.metadata.referral_code
 *
 * Live webhook (no `event` wrapper): event.data.object == `event.data.object` above.
 *
 * NOT in the payload: invited_device_id and every referrer_* field. Those stay
 * as stored in the referral record, so the live invited values are compared
 * against the stored referrer values.
 */
import type Stripe from "stripe";
import { classify, type Referral } from "./rules.js";
import { lookupCode, saveDecisions, toRow, type CodeRecord } from "./supabase.js";

export type WebhookResult =
  | { handled: false; reason: string }
  | { handled: true; row: ReturnType<typeof toRow>; invoiceId: string; amount: number; currency: string };

/** The parts of a Stripe charge we read (see paths above). */
export interface ChargeLike {
  customer?: string | { id: string } | null;
  billing_details?: { email?: string | null } | null;
  payment_method_details?: { card?: { fingerprint?: string | null } | null } | null;
}

interface Options {
  save?: boolean;
  lookup?: (code: string) => Promise<CodeRecord | null>;
  /** Fetches the charge by ID, e.g. (id) => stripe.charges.retrieve(id). */
  getCharge: (chargeId: string) => Promise<ChargeLike>;
}

const idOf = (c: string | { id: string } | null | undefined) => (typeof c === "string" ? c : (c?.id ?? ""));

/**
 * Handles a Stripe `invoice.paid` event. The invoice's subscription metadata
 * carries `referral_code`, which ties back to the referral_codes table (and so
 * to the referral and referrer). The rules then decide, and the decision is
 * upserted into Supabase. Safe to retry: the upsert is keyed on referral_id.
 */
export async function handleEvent(
  event: Stripe.Event,
  referrals: Referral[],
  { save = true, lookup = lookupCode, getCharge }: Options,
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

  const chargeId = idOf((invoice as unknown as { charge?: string | { id: string } | null }).charge);
  if (!chargeId) return { handled: false, reason: "invoice has no charge" };
  const charge = await getCharge(chargeId);

  // Fill the invited side from the live payment; referrer side + device stay as stored.
  const live: Referral = {
    ...referral,
    invited_card_fingerprint: charge.payment_method_details?.card?.fingerprint ?? "",
    invited_billing_email: charge.billing_details?.email ?? "",
    invited_stripe_customer_id: idOf(invoice.customer as string | { id: string } | null) || idOf(charge.customer),
  };

  const row = toRow(
    live.referral_id,
    record.referrer_user_id,
    classify(live),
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
