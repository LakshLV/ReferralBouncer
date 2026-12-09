import { readFileSync } from "node:fs";
import { parseCsv } from "./csv.js";
import type { Referral } from "./rules.js";

export const DEFAULT_CSV = "Notion Referral Credit Export, Aug–Oct 2026.csv";

export function loadReferrals(file = process.env.REFERRALS_CSV ?? DEFAULT_CSV): Referral[] {
  return parseCsv(readFileSync(file, "utf8")) as Referral[];
}
