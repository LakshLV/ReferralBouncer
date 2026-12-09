import type { VercelRequest, VercelResponse } from "@vercel/node";
import { codeRow, db, origin, REFERRAL_ID } from "./_lib.js";

// Maya's page data: her invite link and the credit decision saved in Supabase (if any).
export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const row = await codeRow({ referral_id: REFERRAL_ID });
    if (!row) return res.status(404).json({ error: "no invite code for this referral" });
    const { data } = await db()
      .from("referral_credit_decisions")
      .select("decision, reason_code, decided_at")
      .eq("referral_id", REFERRAL_ID)
      .maybeSingle();
    res.json({ referral_id: REFERRAL_ID, invite_url: `${origin(req)}/?invite=${row.code}`, decision: data });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
}
