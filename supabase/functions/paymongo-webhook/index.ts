import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("PROJECT_URL")!;
const supabaseServiceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

serve(async (req) => {
  try {
    const payload = await req.json();
    console.log("👉 Webhook payload received:", JSON.stringify(payload, null, 2));

    const eventType = payload.data?.attributes?.type;
    const payment = payload.data?.attributes?.data;

    if (!eventType || !payment) {
      console.error("❌ Invalid webhook payload:", payload);
      return new Response("Invalid payload", { status: 400 });
    }

    console.log("👉 Event type:", eventType);

    // ✅ Use payment_intent_id instead of checkout_session_id
    const intentId = payment.attributes?.payment_intent_id;
    console.log("👉 Payment Intent ID:", intentId);

    if (eventType === "payment.paid") {
      const amount = payment.attributes.amount / 100; // PayMongo uses cents
      const paymongo_payment_id = payment.id;
      console.log("✅ Payment confirmed. Amount:", amount, "Payment ID:", paymongo_payment_id);

      // 🔍 Find the pending transaction we created earlier
      const { data: tx, error: findError } = await supabase
        .from("topup_transactions")
        .select("*")
        .eq("paymongo_checkout_id", intentId)  // match with intentId now
        .eq("status", "pending")
        .single();

      if (findError) {
        console.error("❌ Error finding transaction:", findError);
        return new Response("Transaction not found", { status: 404 });
      }

      console.log("👉 Transaction found:", tx);

      if (tx) {
        // ✅ Mark as successful
        const { error: updateError } = await supabase
          .from("topup_transactions")
          .update({
            status: "success",
            paymongo_payment_id,
          })
          .eq("topup_id", tx.topup_id);

        if (updateError) {
          console.error("❌ Error updating transaction:", updateError);
        } else {
          console.log("✅ Transaction marked as success");
        }

        // ✅ Update commuter balance (RPC)
        const { error: rpcError } = await supabase.rpc("increment_balance", {
          commuter_id_input: tx.commuter_id,
          amount_input: amount,
        });

        if (rpcError) {
          console.error("❌ Error updating balance:", rpcError);
        } else {
          console.log("✅ Balance incremented for commuter:", tx.commuter_id);
        }
      }
    }

    return new Response("Webhook received", { status: 200 });
  } catch (err) {
    console.error("❌ Webhook error:", err);
    return new Response("Webhook error", { status: 500 });
  }
});
