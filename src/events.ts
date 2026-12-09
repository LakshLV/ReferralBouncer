// Zod mirror of "PostHog Referral Event Schema.json" (version 2026-11).
import { z } from "zod";

const userId = z.string().regex(/^U-\d{6}$/);
const referralId = z.string().regex(/^REF-\d{5}$/);
const workspaceId = z.string().regex(/^WS-\d{6}$/);
const timestamp = z.string().datetime();

const base = <N extends string>(name: N) => ({
  event: z.literal(name),
  distinct_id: userId,
  timestamp,
});

/** distinct_id must equal properties.referrer_user_id on every event. */
const keyedToReferrer = (e: { distinct_id: string; properties: { referrer_user_id: string } }) =>
  e.distinct_id === e.properties.referrer_user_id;
const keyedMsg = { message: "distinct_id must equal properties.referrer_user_id" };

export const inviteSent = z
  .object({
    ...base("invite_sent"),
    properties: z.strictObject({
      referral_id: referralId,
      referrer_user_id: userId,
      referrer_workspace_id: workspaceId,
    }),
  })
  .strict()
  .refine(keyedToReferrer, keyedMsg);

export const workspaceCreated = z
  .object({
    ...base("workspace_created"),
    properties: z.strictObject({
      referral_id: referralId,
      referrer_user_id: userId,
      invited_workspace_id: workspaceId,
    }),
  })
  .strict()
  .refine(keyedToReferrer, keyedMsg);

export const firstInvoicePaid = z
  .object({
    ...base("first_invoice_paid"),
    properties: z.strictObject({
      referral_id: referralId,
      referrer_user_id: userId,
      invited_workspace_id: workspaceId,
      stripe_invoice_id: z.string().regex(/^in_[A-Za-z0-9]{24}$/),
      plan: z.enum(["plus", "business"]),
      amount_usd: z.number().positive(),
    }),
  })
  .strict()
  .refine(keyedToReferrer, keyedMsg);

const CREDITED = ["CREDIT_NO_LINK", "CREDIT_SAME_DOMAIN_TEAMMATE"] as const;
const HELD = ["HOLD_SAME_SIGNUP_IP"] as const;
const DENIED = [
  "DENY_SAME_CARD",
  "DENY_SAME_STRIPE_CUSTOMER",
  "DENY_SAME_BILLING_EMAIL",
  "DENY_SAME_DEVICE",
] as const;

export const creditDecided = z
  .object({
    ...base("credit_decided"),
    properties: z.strictObject({
      referral_id: referralId,
      referrer_user_id: userId,
      decision: z.enum(["credited", "held_for_review", "denied"]),
      reason_code: z.enum([...DENIED, ...HELD, ...CREDITED]),
      source: z.enum(["backfill", "webhook"]),
    }),
  })
  .strict()
  .refine(keyedToReferrer, keyedMsg)
  .refine(({ properties: p }) => {
    const allowed: readonly string[] =
      p.decision === "credited" ? CREDITED : p.decision === "held_for_review" ? HELD : DENIED;
    return allowed.includes(p.reason_code);
  }, { message: "reason_code does not match decision" });

export type ReferralEvent =
  | z.infer<typeof inviteSent>
  | z.infer<typeof workspaceCreated>
  | z.infer<typeof firstInvoicePaid>
  | z.infer<typeof creditDecided>;

export const EVENT_NAMES = ["invite_sent", "workspace_created", "first_invoice_paid", "credit_decided"] as const;
