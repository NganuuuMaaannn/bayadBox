import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("PROJECT_URL")!;
const supabaseServiceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

serve(async (req) => {
  try {
    const payload = await req.json();
    console.log("👉 Xendit Disbursement webhook:", JSON.stringify(payload, null, 2));

    const data = payload.data ?? payload;

    const status = data.status;
    const reference_id = data.reference_id;

    if (!status || !reference_id || !reference_id.startsWith("payout-")) {
      console.error("❌ Invalid webhook payload:", payload);
      return new Response("Ignored", { status: 200 });
    }

    const payout_id = reference_id.replace("payout-", "");

    const { data: payout } = await supabase
      .from("driver_payouts")
      .select("status, driver_id, amount")
      .eq("payout_id", payout_id)
      .single();

    if (!payout) {
      return new Response("Not found", { status: 404 });
    }

    let newStatus = "pending";
    if (status.toUpperCase() === "SUCCEEDED") newStatus = "success";
    else if (status.toUpperCase() === "FAILED") newStatus = "failed";

    // Refund if failed
    if (newStatus === "failed" && payout.status !== "failed") {
      await supabase.rpc("increment_driver_profit", {
        driver_id_input: payout.driver_id,
        amount_input: payout.amount,
      });
      console.log(`💰 Refunded ₱${payout.amount} to driver ${payout.driver_id}`);
    }

    await supabase
      .from("driver_payouts")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
        xendit_status: status,
      })
      .eq("payout_id", payout_id);

    console.log(`✅ Updated payout ${payout_id} → ${newStatus}`);
    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error("❌ Webhook error:", err);
    return new Response("error", { status: 500 });
  }
});
