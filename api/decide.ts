import type { VercelRequest, VercelResponse } from "@vercel/node";
import type Stripe from "stripe";
import { classify } from "../src/rules.js";
import { toRow } from "../src/supabase.js";
import { codeRow, db, referralRecord, stripe } from "./_lib.js";

// After payment: read the live card / email / customer from Stripe, run the rules, save to Supabase.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const session = await stripe().checkout.sessions.retrieve(String(req.query.session_id ?? ""), {
      expand: ["payment_intent.latest_charge"],
    });
    if (session.payment_status !== "paid") return res.status(402).json({ error: "not paid yet" });

    const record = await codeRow({ code: session.metadata?.referral_code ?? "" });
    if (!record) return res.status(404).json({ error: "unknown referral code" });

    const charge = (session.payment_intent as Stripe.PaymentIntent).latest_charge as Stripe.Charge;
    const customer = typeof session.customer === "string" ? session.customer : (session.customer?.id ?? "");
    const referral = {
      ...referralRecord(), // referrer side + invited device, from the export
      invited_card_fingerprint: charge.payment_method_details?.card?.fingerprint ?? "",
      invited_billing_email: charge.billing_details?.email ?? "",
      invited_stripe_customer_id: customer,
    };

    const c = classify(referral);
    const row = toRow(record.referral_id, record.referrer_user_id, c, new Date().toISOString());
    const { error } = await db().from("referral_credit_decisions").upsert(row, { onConflict: "referral_id" });
    if (error) throw new Error(error.message);
    res.json({ decision: row.decision, reason_code: row.reason_code, decided_at: row.decided_at });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
}
