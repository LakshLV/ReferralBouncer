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

export function toRow(
  referralId: string,
  referrerUserId: string,
  c: Classification,
  decidedAt: string,
) {
  return {
    referral_id: referralId,
    referrer_user_id: referrerUserId,
    decision: DECISION[c.decision],
    reason_code: REASON[c.rule]!,
    decided_at: decidedAt,
  };
}

function client() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_KEY must be set in .env");
  return createClient(url, key, { auth: { persistSession: false } });
}

export interface CodeRecord {
  code: string;
  referral_id: string;
  referrer_user_id: string;
}

export async function saveCodes(rows: CodeRecord[]) {
  const db = client();
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db
      .from("referral_codes")
      .upsert(rows.slice(i, i + 500), { onConflict: "referral_id", ignoreDuplicates: true });
    if (error) throw new Error(`Saving referral codes failed: ${error.message}`);
  }
}

export async function lookupCode(code: string): Promise<CodeRecord | null> {
  const { data, error } = await client()
    .from("referral_codes")
    .select("code, referral_id, referrer_user_id")
    .eq("code", code)
    .maybeSingle();
  if (error) throw new Error(`Code lookup failed: ${error.message}`);
  return data;
}

export async function saveDecisions(rows: ReturnType<typeof toRow>[]) {
  const db = client();
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db
      .from("referral_credit_decisions")
      .upsert(rows.slice(i, i + 500), { onConflict: "referral_id" });
    if (error) throw new Error(`Supabase upsert failed: ${error.message}`);
  }
}

export async function getDecisions() {
  const { data, error } = await client()
    .from("referral_credit_decisions")
    .select("referral_id, decision, reason_code")
    .limit(5000);
  if (error) throw new Error(`Reading decisions failed: ${error.message}`);
  return data ?? [];
}
