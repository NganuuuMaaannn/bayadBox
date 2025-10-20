// supabase/functions/get_verified_drivers/index.ts
import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ✅ Secure Supabase client (uses service role internally)
const supabase = createClient(
  Deno.env.get("PROJECT_URL")!,
  Deno.env.get("SERVICE_ROLE_KEY")!
);

// 🚀 Edge Function
serve(async (req) => {
  try {
    // Only allow GET requests
    if (req.method !== "GET") {
      return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Fetch verified drivers (safe columns only)
    const { data, error } = await supabase
      .from("drivers")
      .select("driver_id, first_name, last_name, email, plate_no, capacity_max, capacity_current")
      .eq("is_verified", true);

    if (error) throw error;

    // ✅ Return only the allowed attributes
    return new Response(JSON.stringify({ success: true, drivers: data }), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
      status: 200,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      {
        headers: { "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
