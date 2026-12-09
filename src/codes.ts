import { randomBytes } from "node:crypto";
import { loadReferrals } from "./referrals.js";
import { saveCodes } from "./supabase.js";

const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"; // no 0/O/1/I/L
const pick = (n: number) =>
  Array.from(randomBytes(n), (b) => ALPHABET[b % ALPHABET.length]).join("");

/** e.g. RC-7K3QX-M9TD2 (30^10 possibilities) */
export const newCode = () => `RC-${pick(5)}-${pick(5)}`;

const rows = loadReferrals().map((r) => ({
  code: newCode(),
  referral_id: r.referral_id,
  referrer_user_id: r.referrer_user_id,
}));
// Existing referrals keep their original code (insert ignores duplicates on referral_id).
await saveCodes(rows);
console.log(`Ensured codes for ${rows.length} referrals.`);
