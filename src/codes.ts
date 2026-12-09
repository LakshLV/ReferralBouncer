import { newCode } from "./code.js";
import { loadReferrals } from "./referrals.js";
import { saveCodes } from "./supabase.js";

const rows = loadReferrals().map((r) => ({
  code: newCode(),
  referral_id: r.referral_id,
  referrer_user_id: r.referrer_user_id,
}));
// Existing referrals keep their original code (insert ignores duplicates on referral_id).
await saveCodes(rows);
console.log(`Ensured codes for ${rows.length} referrals.`);
