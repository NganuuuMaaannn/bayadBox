import { serve } from "https://deno.land/std/http/server.ts";

serve(async (req) => {
  const url = new URL(req.url);

  if (url.pathname.endsWith("/success")) {
    return new Response(null, {
      status: 302,
      headers: { Location: "bayadbox://topup-success" },
    });
  }

  if (url.pathname.endsWith("/cancel")) {
    return new Response(null, {
      status: 302,
      headers: { Location: "bayadbox://topup-cancel" },
    });
  }

  return new Response("Not found", { status: 404 });
});
