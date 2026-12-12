import { onRequestPost as createPayment } from "./functions/api/create-payment.js";
import { onRequestGet as verifyPayment } from "./functions/api/verify-payment.js";
import { onRequestPost as cashfreeWebhook } from "./functions/api/cashfree-webhook.js";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/create-payment") {
      if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
      return createPayment({ request, env, ctx });
    }

    if (url.pathname === "/api/verify-payment") {
      if (request.method !== "GET") return json({ ok: false, error: "Method not allowed." }, 405);
      return verifyPayment({ request, env, ctx });
    }

    if (url.pathname === "/api/cashfree-webhook") {
      if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
      return cashfreeWebhook({ request, env, ctx });
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ ok: false, error: "API route not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
