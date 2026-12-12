/**
 * Cloudflare Worker API: GET /api/verify-payment?order_id=...
 *
 * Verifies a Cashfree order after the customer returns from checkout.
 * The order status is fetched directly from Cashfree; the browser is never
 * trusted to declare a payment successful.
 */
import { cashfreeConfig, cashfreeError, cashfreeFetch, json, safeOrderId } from "../_lib/cashfree.js";

export async function onRequestGet({ request, env }) {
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

  const orderId = safeOrderId(new URL(request.url).searchParams.get("order_id"));
  if (!orderId) {
    return json({ ok: false, error: "Missing or invalid order_id." }, 400);
  }

  try {
    const { response, data } = await cashfreeFetch(
      config,
      `/orders/${encodeURIComponent(orderId)}`
    );

    if (!response.ok) {
      return json({ ok: false, ...cashfreeError(data, response) }, response.status);
    }

    const orderStatus = String(data?.order_status || "");
    const paid = orderStatus === "PAID";
    let payment = null;

    if (paid) {
      try {
        const paymentsResult = await cashfreeFetch(
          config,
          `/orders/${encodeURIComponent(orderId)}/payments`
        );
        if (paymentsResult.response.ok && Array.isArray(paymentsResult.data)) {
          payment =
            paymentsResult.data.find((item) => item?.payment_status === "SUCCESS") ||
            paymentsResult.data[0] ||
            null;
        }
      } catch (error) {
        // The order status is authoritative; payment metadata is optional.
        console.error("Cashfree payment lookup failed:", error);
      }
    }

    return json({
      ok: true,
      paid,
      orderId: String(data?.order_id || orderId),
      orderStatus,
      orderAmount: Number(data?.order_amount || 0),
      currency: String(data?.order_currency || "INR"),
      paymentId: String(payment?.cf_payment_id || ""),
      paymentStatus: String(payment?.payment_status || ""),
      paymentAmount: payment?.payment_amount == null ? null : Number(payment.payment_amount),
      paymentMethod: String(payment?.payment_group || ""),
      paymentTime: String(payment?.payment_time || ""),
      paymentMessage: String(payment?.payment_message || ""),
    });
  } catch (error) {
    console.error("Cashfree verify payment failed:", error);
    return json(
      {
        ok: false,
        error: "Could not verify the payment with Cashfree. Please try again.",
      },
      502
    );
  }
}
