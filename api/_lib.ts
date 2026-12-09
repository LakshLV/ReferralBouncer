import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import type { VercelRequest } from "@vercel/node";
import type { Referral } from "../src/rules.js";

export const REFERRAL_ID = "REF-01604"; // Maya's referral

export const db = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_KEY!, { auth: { persistSession: false } });
export const stripe = () => new Stripe(process.env.STRIPE_SANDBOX_KEY!);

/** Maya's referral record (from the Nov export), kept in an env var so it never goes in git. */
export const referralRecord = (): Referral => ({ ...JSON.parse(process.env.REFERRAL_RECORD!) });

export const origin = (req: VercelRequest) =>
  `https://${req.headers["x-forwarded-host"] ?? req.headers.host}`;

export async function codeRow(by: { code: string } | { referral_id: string }) {
  const q = db().from("referral_codes").select("code, referral_id, referrer_user_id");
  const { data, error } = await ("code" in by ? q.eq("code", by.code) : q.eq("referral_id", by.referral_id)).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
