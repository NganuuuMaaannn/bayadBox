import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("PROJECT_URL")!;
const supabaseServiceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!;
const paymongoSecret = Deno.env.get("PAYMONGO_SECRET_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

serve(async (req) => {
  try {
    const { amount, method, commuter_id } = await req.json();

    if (!paymongoSecret) {
      console.error("❌ PAYMONGO_SECRET_KEY is missing in environment!");
      return new Response(
        JSON.stringify({ error: "Server misconfigured: missing PayMongo key" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // ✅ Create Checkout Session in PayMongo
    const response = await fetch("https://api.paymongo.com/v1/checkout_sessions", {
      method: "POST",
      headers: {
        Authorization: "Basic " + btoa(paymongoSecret + ":"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: {
          attributes: {
            amount: amount * 100, // PayMongo expects cents
            currency: "PHP",
            description: `Top-up for commuter ${commuter_id}`,
            line_items: [
              {
                name: "Wallet Top-up",
                amount: amount * 100,
                currency: "PHP",
                quantity: 1,
              },
            ],
            payment_method_types: [method],
            success_url: "https://ukbwksiqzueclsvsqfiu.supabase.co/functions/v1/paymongo-redirect/success",
            cancel_url: "https://ukbwksiqzueclsvsqfiu.supabase.co/functions/v1/paymongo-redirect/cancel",
          },
        },
      }),
    });

    const result = await response.json();
    console.log("👉 PayMongo response:", result);

    if (!response.ok) {
      return new Response(JSON.stringify({ error: result }), {
        status: response.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    const checkout_id = result.data.id;
    const checkout_url = result.data.attributes.checkout_url;
    const intent_id = result.data.attributes.payment_intent.id;

    // ✅ Insert a pending topup record
    await supabase.from("topup_transactions").insert({
      topup_id: crypto.randomUUID(),
      commuter_id,
      amount,
      method,
      status: "pending",
      paymongo_checkout_id: intent_id,
    });

    return new Response(JSON.stringify({ checkout_url }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("❌ Unexpected error:", err);
    return new Response(JSON.stringify({ error: "Failed to create checkout" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
