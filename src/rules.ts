export type Decision = "denied" | "hold" | "accepted";

export interface Referral {
  referral_id: string;
  referrer_user_id: string;
  referrer_email: string;
  referrer_stripe_customer_id: string;
  referrer_card_fingerprint: string;
  referrer_device_id: string;
  invited_user_id: string;
  invited_device_id: string;
  invited_stripe_customer_id: string;
  invited_card_fingerprint: string;
  invited_billing_email: string;
  [key: string]: string;
}

export interface Rule {
  id: string;
  decision: Exclude<Decision, "accepted">;
  description: string;
  matches: (r: Referral) => boolean;
}

const same = (a: string | undefined, b: string | undefined): boolean => {
  const x = (a ?? "").trim().toLowerCase();
  const y = (b ?? "").trim().toLowerCase();
  return x !== "" && x === y;
};

/** Evaluated in order; the first match wins, so card match beats device/domain. */
export const RULES: Rule[] = [
  {
    id: "DENY_SAME_USER_ID",
    decision: "denied",
    description: "Referrer user ID equals invited user ID",
    matches: (r) => same(r.referrer_user_id, r.invited_user_id),
  },
  {
    id: "DENY_SAME_CARD",
    decision: "denied",
    description: "Referrer and invited share a card fingerprint",
    matches: (r) => same(r.referrer_card_fingerprint, r.invited_card_fingerprint),
  },
  {
    id: "DENY_SAME_STRIPE_CUSTOMER",
    decision: "denied",
    description: "Referrer and invited share a Stripe customer ID",
    matches: (r) => same(r.referrer_stripe_customer_id, r.invited_stripe_customer_id),
  },
  {
    id: "DENY_SAME_EMAIL",
    decision: "denied",
    description: "Invited billing email equals referrer email",
    matches: (r) => same(r.referrer_email, r.invited_billing_email),
  },
  {
    id: "HOLD_SAME_DEVICE",
    decision: "hold",
    description: "Referrer and invited share a device ID (and no deny rule matched)",
    matches: (r) => same(r.referrer_device_id, r.invited_device_id),
  },
];

export interface Classification {
  decision: Decision;
  rule: string; // matched rule id, or "ACCEPT_DEFAULT"
  reasons: string[]; // every rule that matched (for audit)
}

export function classify(r: Referral): Classification {
  const hits = RULES.filter((rule) => rule.matches(r));
  const first = hits[0];
  return {
    decision: first?.decision ?? "accepted",
    rule: first?.id ?? "ACCEPT_DEFAULT",
    reasons: hits.map((h) => h.id),
  };
}
