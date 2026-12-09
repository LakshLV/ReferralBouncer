// One-time setup for Maya's page: stores her invite code in Supabase and prints the record for the REFERRAL_RECORD env var.
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "./csv.js";
import { newCode } from "./code.js";
import { saveCodes } from "./supabase.js";

const file = process.argv[2]!;
const r = parseCsv(readFileSync(file, "utf8")).find((x) => x.referral_id === "REF-01604");
if (!r) throw new Error("REF-01604 not found");
const keep = ["referral_id","referrer_user_id","referrer_email","referrer_stripe_customer_id","referrer_card_fingerprint","referrer_device_id","invited_device_id"];
const record = Object.fromEntries(keep.map((k) => [k, r[k] ?? ""]));
writeFileSync(process.argv[3]!, JSON.stringify(record));
await saveCodes([{ code: newCode(), referral_id: r.referral_id!, referrer_user_id: r.referrer_user_id! }]);
console.log("code saved; record written");
