import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FIXED_DEPOSIT = 20; // GBP, used when the booking has no estimated price

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { booking_ref, origin } = await req.json();
    if (!booking_ref) return json({ ok: false, error: "missing_ref" }, 400);

    let base = "https://www.ifixture.co.uk";
    try {
      const u = new URL(origin);
      if (u.hostname === "www.ifixture.co.uk" || u.hostname === "ifixture.co.uk" || u.hostname.endsWith(".vercel.app")) {
        base = u.origin;
      }
    } catch { /* keep default */ }

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY") || "";
    // NOTE (14 Dec 2026): test-mode guard temporarily removed on owner's
    // instruction so bookings can be tested with the test key on the live
    // site (no real traffic yet). Restore before real launch: if prod
    // origin and key is not sk_live_, return { ok:false, error:"test_mode" }.

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: booking, error } = await supabase
      .from("bookings").select("*").eq("booking_ref", booking_ref).single();
    if (error || !booking) return json({ ok: false, error: "not_found" }, 404);
    if (booking.deposit_paid) return json({ ok: false, error: "already_paid" });

    const price = Number(booking.estimated_price);
    const hasPrice = !!price && price > 0;
    const deposit = hasPrice ? Math.round(price * 0.35 * 100) / 100 : FIXED_DEPOSIT;
    const pence = Math.round(deposit * 100);
    const label = [booking.repair_type, booking.device_model].filter(Boolean).join(" - ");

    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("success_url", base + "/?paid=1&ref=" + booking_ref + "&session_id={CHECKOUT_SESSION_ID}#book");
    form.set("cancel_url", base + "/?cancelled=1&ref=" + booking_ref + "#book");
    form.set("line_items[0][quantity]", "1");
    form.set("line_items[0][price_data][currency]", "gbp");
    form.set("line_items[0][price_data][unit_amount]", String(pence));
    form.set(
      "line_items[0][price_data][product_data][name]",
      "iFixture repair deposit" + (hasPrice ? " (35%)" : "") + (label ? " - " + label : ""),
    );
    form.set(
      "line_items[0][price_data][product_data][description]",
      "Booking ref " + booking_ref + ". " +
        (hasPrice
          ? "Remaining balance of £" + (price - deposit).toFixed(2) + " payable at your doorstep after repair."
          : "This deposit is deducted from your final repair bill at your doorstep."),
    );
    form.set("metadata[booking_ref]", booking_ref);
    form.set("payment_intent_data[metadata][booking_ref]", booking_ref);
    if (booking.email) form.set("customer_email", booking.email);

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + stripeKey,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    const session = await res.json();
    if (!res.ok) return json({ ok: false, error: "stripe_error", detail: (session && session.error && session.error.message) || res.status }, 502);

    await supabase.from("bookings")
      .update({ deposit_amount: deposit, stripe_session_id: session.id })
      .eq("booking_ref", booking_ref);

    return json({ ok: true, url: session.url, deposit_amount: deposit });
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
