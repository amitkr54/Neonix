/**
 * Cloudflare Worker API: POST /api/create-payment
 *
 * Creates a Cashfree Payment Gateway order server-side and returns the
 * payment_session_id used by the Cashfree JS SDK on checkout.html.
 *
 * Required environment variables:
 *   CASHFREE_APP_ID, CASHFREE_SECRET_KEY
 * Optional:
 *   CASHFREE_ENV ("sandbox" default, or "production")
 *   CASHFREE_API_VERSION (defaults to 2023-08-01)
 */
import {
  cashfreeConfig,
  cashfreeError,
  cashfreeFetch,
  cleanPhone,
  json,
  newOrderId,
  safeOrderId,
} from "../_lib/cashfree.js";
import { normalizeOrderSnapshot, savePendingOrder } from "../_lib/orders.js";

export async function onRequestPost({ request, env }) {
  const config = cashfreeConfig(env);

  if (!config.configured) {
    return json(
      {
        ok: false,
        unconfigured: true,
        error:
          "Cashfree is not configured. Add CASHFREE_APP_ID and CASHFREE_SECRET_KEY to the Cloudflare Worker environment.",
      },
      501
    );
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const amount = Math.round((Number(payload.amount) || 0) * 100) / 100;
  const name = String(payload.customer?.name || "").trim().slice(0, 100);
  const email = String(payload.customer?.email || "").trim().slice(0, 100);
  const phone = cleanPhone(payload.customer?.phone);
  const orderRef = safeOrderId(payload.orderRef) || newOrderId();
  const payMode = String(payload.payMode || "full") === "advance50" ? "advance50" : "full";

  if (!Number.isFinite(amount) || amount < 1 || amount > 1000000) {
    return json({ ok: false, error: "Please provide a valid order amount." }, 400);
  }
  if (name.length < 3) {
    return json({ ok: false, error: "Please enter your full name." }, 400);
  }
  if (phone.length !== 10) {
    return json({ ok: false, error: "Please enter a valid 10-digit mobile number." }, 400);
  }

  const origin = new URL(request.url).origin;
  const returnUrl = `${origin}/checkout.html?status=cashfree_return&order_id=${encodeURIComponent(orderRef)}`;
  const notifyUrl = `${origin}/api/cashfree-webhook`;

  const orderBody = {
    order_id: orderRef,
    order_amount: amount,
    order_currency: "INR",
    customer_details: {
      customer_id: `NX${phone}`,
      customer_name: name,
      customer_email: email,
      customer_phone: phone,
    },
    order_meta: {
      return_url: returnUrl,
      notify_url: notifyUrl,
    },
    order_note: `Neonix ${payMode === "advance50" ? "50% advance" : "full payment"} (${orderRef})`.slice(0, 200),
    order_tags: {
      source: "neonix-website",
      pay_mode: payMode,
    },
  };

  try {
    const { response, data } = await cashfreeFetch(config, "/orders", {
      method: "POST",
      body: JSON.stringify(orderBody),
    });

    if (!response.ok || !data?.payment_session_id) {
      return json({ ok: false, ...cashfreeError(data, response) }, response.ok ? 502 : response.status);
    }

    const finalOrderRef = String(data.order_id || orderRef);
    try {
      const snapshot = normalizeOrderSnapshot(payload, {
        orderRef: finalOrderRef,
        amount,
        payMode,
      });
      if (snapshot.ok) {
        await savePendingOrder(env, snapshot.order);
      }
    } catch (error) {
      // Do not block checkout if order logging has a transient issue; Cashfree
      // still created the order and the cart flow can continue.
      console.error("Could not save pending order record:", finalOrderRef, error && error.message);
    }

    return json({
      ok: true,
      orderRef: finalOrderRef,
      paymentSessionId: String(data.payment_session_id),
      mode: config.mode,
      amount,
      currency: "INR",
    });
  } catch (error) {
    console.error("Cashfree create order failed:", error);
    return json(
      {
        ok: false,
        error: "Could not reach Cashfree. Please try again in a moment.",
      },
      502
    );
  }
}
