import { createServer } from "node:http";
import Stripe from "stripe";
import { loadReferrals } from "./referrals.js";
import { handleEvent } from "./webhook.js";

const secret = process.env.STRIPE_WEBHOOK_SECRET;
if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET must be set in .env");

const secretKey = process.env.STRIPE_SECRET_KEY;
if (!secretKey) throw new Error("STRIPE_SECRET_KEY must be set in .env (used to fetch the charge)");
const stripe = new Stripe(secretKey);
const referrals = loadReferrals();
const port = Number(process.env.PORT ?? 3000);

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhook") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  try {
    const event = stripe.webhooks.constructEvent(
      Buffer.concat(chunks),
      String(req.headers["stripe-signature"] ?? ""),
      secret,
    );
    const result = await handleEvent(event, referrals, { getCharge: (id) => stripe.charges.retrieve(id) });
    console.log(event.id, JSON.stringify(result));
    res.writeHead(200).end("ok");
  } catch (err) {
    console.error(err);
    const bad = err instanceof Stripe.errors.StripeSignatureVerificationError;
    res.writeHead(bad ? 400 : 500).end(bad ? "bad signature" : "error");
  }
}).listen(port, () => console.log(`Listening on :${port}/webhook (${referrals.length} referrals)`));
