// Creates (or reuses) the referral funnel insight in PostHog and prints the link PostHog returns.
const host = process.env.POSTHOG_HOST ?? "https://us.posthog.com";
const project = process.env.POSTHOG_PROJECT_ID;
const token = process.env.POSTHOG_KEY; // personal API key
if (!project || !token) throw new Error("POSTHOG_PROJECT_ID and POSTHOG_KEY must be set in .env");

const NAME = "Referral funnel: invited vs paid (Aug-Oct 2026)";
const call = async (path: string, init?: RequestInit) => {
  const res = await fetch(`${host}/api/projects/${project}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json() as Promise<any>;
};

const source = {
  kind: "FunnelsQuery",
  series: ["invite_sent", "workspace_created", "first_invoice_paid", "credit_decided"].map((event) => ({
    kind: "EventsNode",
    event,
    name: event,
  })),
  // Events are keyed to the referrer, so count each referral once instead of each referrer.
  funnelsFilter: {
    funnelVizType: "steps",
    funnelOrderType: "ordered",
    funnelWindowInterval: 90,
    funnelWindowIntervalUnit: "day",
    funnelAggregateByHogQL: "properties.referral_id",
  },
  dateRange: { date_from: "2026-08-01", date_to: "2026-12-31" },
};

// Wait for ingestion, then check the counts.
let steps: { name: string; count: number }[] = [];
for (let i = 0; i < 20; i++) {
  const r = await call("/query/", { method: "POST", body: JSON.stringify({ query: source, refresh: "force_blocking" }) });
  steps = r.results;
  if (steps?.[3]?.count === 40) break;
  await new Promise((s) => setTimeout(s, 6000));
}
console.log(steps.map((s) => `${s.name}: ${s.count}`).join("\n"));

const existing = (await call(`/insights/?search=${encodeURIComponent("Referral funnel")}`)).results.find((i: any) => i.name === NAME);
const insight =
  existing ??
  (await call("/insights/", {
    method: "POST",
    body: JSON.stringify({ name: NAME, query: { kind: "InsightVizNode", source } }),
  }));
console.log(`${host}/project/${project}/insights/${insight.short_id}`);
