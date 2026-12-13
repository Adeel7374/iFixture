import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { session_id } = await req.json();
    if (!session_id) return json({ ok: false, error: "missing_session" }, 400);

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions/" + session_id, {
      headers: { Authorization: "Bearer " + Deno.env.get("STRIPE_SECRET_KEY") },
    });
    const session = await res.json();
    if (!res.ok) return json({ ok: false, error: "stripe_error" }, 502);

    const paid = session.payment_status === "paid";
    const ref = (session.metadata && session.metadata.booking_ref) || null;

    if (paid && ref) {
      const supabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      );
      await supabase.from("bookings")
        .update({ deposit_paid: true, status: "Confirmed" })
        .eq("booking_ref", ref);
    }
    return json({
      ok: true,
      paid,
      booking_ref: ref,
      deposit_amount: session.amount_total ? session.amount_total / 100 : null,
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
