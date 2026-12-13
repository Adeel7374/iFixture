import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const name = String(b.customer_name || "").trim();
    const phone = String(b.phone || "").trim();
    if (!name || !phone) return json({ ok: false, error: "name and phone required" }, 400);

    // Normalise UK numbers to +44; keep any other number exactly as entered
    // so a booking is never lost over phone format.
    let p = phone.replace(/[\s()-]/g, "");
    if (/^07\d{9}$/.test(p)) p = "+44" + p.slice(1);
    else if (/^447\d{9}$/.test(p)) p = "+" + p;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    let ref = "";
    for (let i = 0; i < 5; i++) {
      ref = "IF-" + Math.random().toString(36).slice(2, 7).toUpperCase();
      const { error } = await supabase.from("bookings").insert({
        booking_ref: ref,
        customer_name: name,
        phone: p,
        email: String(b.email || "").trim() || null,
        postcode: String(b.postcode || "").trim() || null,
        device_brand: String(b.device_brand || "").trim() || null,
        device_model: String(b.device_model || "").trim() || null,
        repair_type: String(b.repair_type || "").trim() || null,
        estimated_price: b.estimated_price ? Number(b.estimated_price) : null,
        preferred_date: b.preferred_date || null,
        preferred_time: String(b.preferred_time || "").trim() || null,
        whatsapp_consent: !!b.whatsapp_consent,
      }).select("id").single();
      if (!error) break;
      if (error.code !== "23505") throw error;
      ref = "";
    }
    if (!ref) throw new Error("could not create booking");
    return json({ ok: true, booking_ref: ref });
  } catch (e) {
    return json({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
