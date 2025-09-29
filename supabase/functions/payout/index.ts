import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("PROJECT_URL")!;
const supabaseServiceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!;
const xenditSecret = Deno.env.get("XENDIT_SECRET_KEY")!;

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

serve(async (req) => {
  try {
    const { driver_id, amount } = await req.json();

    if (!xenditSecret) {
      return new Response(JSON.stringify({ error: "Missing Xendit key" }), { status: 500 });
    }

    // ✅ Fetch driver
    const { data: driver, error: driverError } = await supabase
      .from("drivers")
      .select("gcash_number, first_name, last_name, profit")
      .eq("driver_id", driver_id)
      .single();

    if (driverError || !driver) {
      return new Response(JSON.stringify({ error: "Driver not found" }), { status: 404 });
    }

    if (!driver.gcash_number) {
      return new Response(JSON.stringify({ error: "GCash not set" }), { status: 400 });
    }

    if (driver.profit < amount) {
      return new Response(JSON.stringify({ error: "Insufficient balance" }), { status: 400 });
    }

    // ✅ Create payout record
    const payout_id = crypto.randomUUID();
    await supabase.from("driver_payouts").insert({
      payout_id,
      driver_id,
      amount,
      status: "initiated",
    });

    // ✅ Deduct profit
    await supabase
      .from("drivers")
      .update({ profit: driver.profit - amount })
      .eq("driver_id", driver_id);
    
    const idempotencyKey = crypto.randomUUID();

    // ✅ Call Xendit Payouts API
    const response = await fetch("https://api.xendit.co/v2/payouts", {
      method: "POST",
      headers: {
        Authorization: "Basic " + btoa(xenditSecret + ":"),
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        reference_id: `payout-${payout_id}`,
        channel_code: "PH_GCASH",
        channel_properties: {
          account_number: driver.gcash_number,
          account_holder_name: `${driver.first_name} ${driver.last_name}`,
        },
        amount: amount,
        currency: "PHP",
        description: "Driver profit cash out",
      }),
    });

    const result = await response.json();
    console.log("👉 Xendit Payout response:", result);

    if (!response.ok) {
      await supabase
        .from("driver_payouts")
        .update({ status: "failed", error_message: JSON.stringify(result) })
        .eq("payout_id", payout_id);

      return new Response(JSON.stringify({ error: result }), { status: 400 });
    }

    await supabase
      .from("driver_payouts")
      .update({ status: "pending", xendit_ref: result.id })
      .eq("payout_id", payout_id);

    return new Response(JSON.stringify({ success: true, payout_id }), { status: 200 });
  } catch (err) {
    console.error("❌ Payout error:", err);
    return new Response(JSON.stringify({ error: "Failed to process payout" }), { status: 500 });
  }
});
