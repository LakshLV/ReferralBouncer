import { createHash } from "node:crypto";
import { loadReferrals } from "./referrals.js";
import { creditDecided, EVENT_NAMES, firstInvoicePaid, inviteSent, workspaceCreated, type ReferralEvent } from "./events.js";
import { getDecisions } from "./supabase.js";

/** Supabase reason codes -> schema reason codes. Applied only when sending; the table is unchanged. */
export const REASON_TO_SCHEMA: Record<string, string> = {
  card_match: "DENY_SAME_CARD",
  stripe_customer_match: "DENY_SAME_STRIPE_CUSTOMER",
  email_match: "DENY_SAME_BILLING_EMAIL",
  device_match: "HOLD_SAME_SIGNUP_IP", // stays a hold
  new_payer: "CREDIT_NO_LINK", // CREDIT_SAME_DOMAIN_TEAMMATE is never used: our rules don't separate it
};

/** Export dates are date-only; the schema needs an ISO date-time (UTC). */
const at = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00Z` : d);

export async function buildEvents(): Promise<ReferralEvent[]> {
  const referrals = loadReferrals();
  const decisions = new Map((await getDecisions()).map((d) => [d.referral_id, d]));
  const out: ReferralEvent[] = [];

  for (const r of referrals) {
    const d = decisions.get(r.referral_id);
    if (!d) throw new Error(`No Supabase decision for ${r.referral_id}; run npm run sync first.`);
    const reason = REASON_TO_SCHEMA[d.reason_code];
    if (!reason) throw new Error(`${r.referral_id}: stored reason_code "${d.reason_code}" has no schema mapping; stopping.`);
    const key = { distinct_id: r.referrer_user_id };
    const ref = { referral_id: r.referral_id, referrer_user_id: r.referrer_user_id };

    out.push(
      inviteSent.parse({
        event: "invite_sent", ...key, timestamp: at(r.invite_sent_at!),
        properties: { ...ref, referrer_workspace_id: r.referrer_workspace_id },
      }),
      workspaceCreated.parse({
        event: "workspace_created", ...key, timestamp: at(r.workspace_created_at!),
        properties: { ...ref, invited_workspace_id: r.invited_workspace_id },
      }),
      firstInvoicePaid.parse({
        event: "first_invoice_paid", ...key, timestamp: at(r.first_invoice_paid_at!),
        properties: {
          ...ref, invited_workspace_id: r.invited_workspace_id, stripe_invoice_id: r.stripe_invoice_id,
          plan: r.plan, amount_usd: Number(r.first_payment_amount),
        },
      }),
      // decision + reason from Supabase; timestamp = this referral's own credited_at from the export.
      creditDecided.parse({
        event: "credit_decided", ...key, timestamp: at(r.credited_at!),
        properties: { ...ref, decision: d.decision, reason_code: reason, source: "backfill" },
      }),
    );
  }

  for (const name of EVENT_NAMES) {
    const n = out.filter((e) => e.event === name).length;
    if (n !== referrals.length) throw new Error(`${name}: expected ${referrals.length}, built ${n}`);
  }
  for (const e of out) {
    const t = e.timestamp.slice(0, 7);
    if (t < "2026-08" || t > "2026-10") throw new Error(`${e.event} ${e.properties.referral_id} is outside Aug-Oct 2026: ${e.timestamp}`);
  }
  return out;
}

/** Stable per (event, referral) so a re-run does not double count. Added after schema validation. */
const uuidFor = (e: ReferralEvent) => {
  const h = createHash("sha1").update(`${e.event}:${e.properties.referral_id}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

export async function sendBatch(events: ReferralEvent[]) {
  const key = process.env.POSTHOG_PROJECT_API_KEY;
  if (!key) throw new Error("POSTHOG_PROJECT_API_KEY must be set in .env");
  for (let i = 0; i < events.length; i += 100) {
    const res = await fetch("https://us.i.posthog.com/batch/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        historical_migration: true,
        batch: events.slice(i, i + 100).map((e) => ({ ...e, uuid: uuidFor(e) })),
      }),
    });
    if (!res.ok) throw new Error(`PostHog batch failed: ${res.status} ${await res.text()}`);
  }
}
