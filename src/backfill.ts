import { buildEvents, sendBatch } from "./posthog.js";

const events = await buildEvents(); // validates every event against the schema mirror
const counts: Record<string, number> = {};
for (const e of events) counts[e.event] = (counts[e.event] ?? 0) + 1;
console.log(`Built ${events.length} valid events:`, counts);

if (process.argv.includes("--send")) {
  await sendBatch(events);
  console.log("Sent to PostHog.");
} else {
  console.log("Dry run. Add --send to send.");
}
