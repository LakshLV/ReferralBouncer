import type { VercelRequest, VercelResponse } from "@vercel/node";
import { codeRow, origin, stripe } from "./_lib.js";

// The invited friend clicks Pay: create a Stripe test-mode Checkout session tied to the invite code.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const code = String(req.query.code ?? "");
    if (!(await codeRow({ code }))) return res.status(404).json({ error: "unknown invite code" });
    const base = origin(req);
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      customer_creation: "always",
      line_items: [{
        quantity: 1,
        price_data: { currency: "usd", unit_amount: 3600, product_data: { name: "Notion Plus, 3 seats" } },
      }],
      metadata: { referral_code: code },
      success_url: `${base}/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/?invite=${code}`,
    });
    res.json({ url: session.url });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
}
