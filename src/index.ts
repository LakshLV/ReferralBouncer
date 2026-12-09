import { readFileSync } from "node:fs";
import { parseCsv } from "./csv.js";
import { classify, RULES, type Referral } from "./rules.js";

const file = process.argv[2] ?? "Notion Referral Credit Export, Aug–Oct 2026.csv";
const referrals = parseCsv(readFileSync(file, "utf8")) as Referral[];
const results = referrals.map((r) => ({ r, c: classify(r) }));

const counts: Record<string, number> = {};
for (const { c } of results) counts[c.decision] = (counts[c.decision] ?? 0) + 1;
console.log(`Classified ${results.length} referrals:`, counts, "\n");

const show = (label: string, rule: string, reasons?: string) => {
  const hit = results.find(({ c }) => c.rule === rule);
  console.log(`${label}${hit ? "" : "  (no example in data)"}`);
  if (hit) console.log(`  ${hit.r.referral_id} -> ${hit.c.decision} [${hit.c.reasons.join(", ")}]`);
};

console.log("== DENIED ==");
for (const rule of RULES.filter((x) => x.decision === "denied")) show(`${rule.id}: ${rule.description}`, rule.id);
console.log("\n== HOLD ==");
const hold = RULES.find((x) => x.decision === "hold")!;
show(`${hold.id}: ${hold.description}`, hold.id);
console.log("\n== SAFE ==");
show("ACCEPT_DEFAULT: no rule matched", "ACCEPT_DEFAULT");
console.log("\n== Card match beats device/domain ==");
const prio = results.find(({ c }) => c.rule === "DENY_SAME_CARD" && c.reasons.includes("HOLD_SAME_DEVICE"));
console.log(prio ? `  ${prio.r.referral_id} -> ${prio.c.decision} [${prio.c.reasons.join(", ")}]` : "  (none in data)");
console.log("\nAll results:");
for (const { r, c } of results) console.log(`  ${r.referral_id}\t${c.decision}\t${c.reasons.join(",") || "-"}`);
