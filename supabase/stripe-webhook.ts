import { createClient } from "jsr:@supabase/supabase-js@2";

// Stripe webhook: records the payment on the booking even if the customer
// closes the tab after paying and never returns to the site.
// Deploy with JWT verification OFF (Stripe cannot send a Supabase JWT);
// authenticity is checked via the Stripe signature + STRIPE_WEBHOOK_SECRET.

Deno.serve(async (req) => {
  try {
    const payload = await req.text();
    const sig = req.headers.get("stripe-signature") || "";
    const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";
    if (!(await verifySignature(payload, sig, secret))) {
      return new Response("bad signature", { status: 400 });
    }

    const event = JSON.parse(payload);
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      if (session.payment_status === "paid") {
        // Fetch the session expanded so card/receipt details are available.
        const res = await fetch(
          "https://api.stripe.com/v1/checkout/sessions/" + session.id +
            "?expand[]=payment_intent.latest_charge",
          { headers: { Authorization: "Bearer " + Deno.env.get("STRIPE_SECRET_KEY") } },
        );
        if (res.ok) await recordPayment(await res.json());
      }
    }
    return new Response(JSON.stringify({ received: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});

async function recordPayment(session: any) {
  const ref = (session.metadata && session.metadata.booking_ref) || null;
  if (!ref) return;
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data: booking } = await supabase
    .from("bookings").select("*").eq("booking_ref", ref).single();
  if (!booking || booking.deposit_paid) return;

  const amountPaid = session.amount_total ? session.amount_total / 100 : null;
  const price = Number(booking.estimated_price);
  const balanceDue = price > 0 && amountPaid != null
    ? Math.round((price - amountPaid) * 100) / 100
    : null;
  const pi = session.payment_intent && typeof session.payment_intent === "object"
    ? session.payment_intent
    : null;
  const charge = pi && pi.latest_charge && typeof pi.latest_charge === "object"
    ? pi.latest_charge
    : null;
  const card = charge && charge.payment_method_details && charge.payment_method_details.card;

  await supabase.from("bookings").update({
    deposit_paid: true,
    status: "Confirmed",
    amount_paid: amountPaid,
    balance_due: balanceDue,
    currency: session.currency || "gbp",
    payment_intent_id: pi ? pi.id : (typeof session.payment_intent === "string" ? session.payment_intent : null),
    payment_method: card ? (card.brand + " ****" + card.last4) : null,
    receipt_url: charge ? charge.receipt_url : null,
    paid_at: new Date().toISOString(),
  }).eq("booking_ref", ref);
}

async function verifySignature(payload: string, header: string, secret: string) {
  if (!secret) return false;
  const parts: Record<string, string> = {};
  for (const p of header.split(",")) {
    const [k, v] = p.split("=");
    if (k && v) parts[k.trim()] = v.trim();
  }
  if (!parts.t || !parts.v1) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(parts.t + "." + payload),
  );
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === parts.v1;
}
