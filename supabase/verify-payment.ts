import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Saves the full payment record on the booking once Stripe confirms payment.
// Shared logic with stripe-webhook (which covers customers who close the tab
// after paying); both write the same fields, so either path is enough.
export async function recordPayment(session: any) {
  const ref = (session.metadata && session.metadata.booking_ref) || null;
  if (!ref) return null;
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data: booking } = await supabase
    .from("bookings").select("*").eq("booking_ref", ref).single();
  if (!booking) return null;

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

  return { booking_ref: ref, amount_paid: amountPaid, balance_due: balanceDue };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { session_id } = await req.json();
    if (!session_id) return json({ ok: false, error: "missing_session" }, 400);

    const res = await fetch(
      "https://api.stripe.com/v1/checkout/sessions/" + session_id +
        "?expand[]=payment_intent.latest_charge",
      { headers: { Authorization: "Bearer " + Deno.env.get("STRIPE_SECRET_KEY") } },
    );
    const session = await res.json();
    if (!res.ok) return json({ ok: false, error: "stripe_error" }, 502);

    const paid = session.payment_status === "paid";
    let recorded = null;
    if (paid) recorded = await recordPayment(session);

    return json({
      ok: true,
      paid,
      booking_ref: recorded ? recorded.booking_ref : ((session.metadata && session.metadata.booking_ref) || null),
      amount_paid: recorded ? recorded.amount_paid : (session.amount_total ? session.amount_total / 100 : null),
      balance_due: recorded ? recorded.balance_due : null,
    });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
