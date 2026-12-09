import { createClient } from "@supabase/supabase-js";
import type { Classification, Decision } from "./rules.js";

const DECISION: Record<Decision, string> = {
  accepted: "credited",
  hold: "held_for_review",
  denied: "denied",
};

const REASON: Record<string, string> = {
  DENY_SAME_CARD: "card_match",
  DENY_SAME_STRIPE_CUSTOMER: "stripe_customer_match",
  DENY_SAME_EMAIL: "email_match",
  HOLD_SAME_DEVICE: "device_match",
  ACCEPT_DEFAULT: "new_payer",
};

export function toRow(referralId: string, c: Classification, decidedAt: string) {
  return {
    referral_id: referralId,
    decision: DECISION[c.decision],
    reason_code: REASON[c.rule]!,
    decided_at: decidedAt,
  };
}

export async function saveDecisions(rows: ReturnType<typeof toRow>[]) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_KEY must be set in .env");
  const db = createClient(url, key, { auth: { persistSession: false } });
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db
      .from("referral_credit_decisions")
      .upsert(rows.slice(i, i + 500), { onConflict: "referral_id" });
    if (error) throw new Error(`Supabase upsert failed: ${error.message}`);
  }
}
