/**
 * Cloudflare Worker API: GET /api/verify-payment?order_id=...
 *
 * Verifies a Cashfree order after the customer returns from checkout.
 * The order status is fetched directly from Cashfree; the browser is never
 * trusted to declare a payment successful.
 */
import { cashfreeConfig, cashfreeError, cashfreeFetch, json, safeOrderId } from "../_lib/cashfree.js";
import {
  mapCashfreeOrderStatus,
  markOrderPaid,
  sendPaidOrderAlert,
  updateOrderStatus,
} from "../_lib/orders.js";

export async function onRequestGet({ request, env, ctx }) {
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

    const storedOrderRef = String(data?.order_id || orderId);
    try {
      if (paid) {
        const paymentId = String(payment?.cf_payment_id || "");
        const paymentAmount =
          payment?.payment_amount == null ? null : Number(payment.payment_amount);
        await markOrderPaid(env, {
          orderRef: storedOrderRef,
          paymentId,
          paymentStatus: String(payment?.payment_status || "SUCCESS"),
          paymentMethod: String(payment?.payment_group || ""),
          paidAmount: paymentAmount == null ? Number(data?.order_amount || 0) : paymentAmount,
          paidAt: String(payment?.payment_time || ""),
          orderStatus,
        });
        const alertTask = sendPaidOrderAlert(env, storedOrderRef).catch((error) => {
          console.error("Paid order alert task failed:", storedOrderRef, error && error.message);
        });
        if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(alertTask);
        else await alertTask;
      } else {
        await updateOrderStatus(env, {
          orderRef: storedOrderRef,
          status: mapCashfreeOrderStatus(orderStatus),
          paymentStatus: orderStatus,
        });
      }
    } catch (error) {
      console.error("Could not save payment status:", storedOrderRef, error && error.message);
    }

    return json({
      ok: true,
      paid,
      orderId: storedOrderRef,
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
