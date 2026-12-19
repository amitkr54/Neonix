/**
 * Cloudflare Worker API: /api/admin/orders
 *
 * GET  - list stored orders + alert configuration status
 * POST - actions: refresh-pending, mark-fulfilled, resend-email
 *
 * Protected by ORDER_ADMIN_KEY (Cloudflare Worker secret). The key is sent by
 * the dashboard as an Authorization: Bearer header and is never stored in a URL.
 */
import { cashfreeConfig, cashfreeError, cashfreeFetch, json } from "../_lib/cashfree.js";
import {
  SITE_URL,
  emailAlertsConfigured,
  getOrderPreview,
  isOrderRef,
  listOrders,
  listPendingOrders,
  mapCashfreeOrderStatus,
  markOrderPaid,
  resolveFromEmail,
  resolveNotifyEmails,
  sendPaidOrderAlert,
  setOrderFulfilled,
  toMoney,
  updateOrderStatus,
} from "../_lib/orders.js";

async function safeEqual(a, b) {
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(String(a))),
    crypto.subtle.digest("SHA-256", encoder.encode(String(b))),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let index = 0; index < bytesA.length; index += 1) {
    diff |= bytesA[index] ^ bytesB[index];
  }
  return diff === 0;
}

async function requireAdmin(request, env) {
  const expected = String((env && env.ORDER_ADMIN_KEY) || "").trim();
  if (!expected) {
    return {
      response: json(
        {
          ok: false,
          configured: false,
          error:
            "Order dashboard is not configured yet. Add ORDER_ADMIN_KEY in Cloudflare Workers & Pages \u2192 neonix \u2192 Settings \u2192 Variables and Secrets, then redeploy.",
        },
        503
      ),
    };
  }

  const authHeader = String(request.headers.get("authorization") || "");
  const provided = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!provided) {
    return {
      response: json({ ok: false, error: "Enter the dashboard access key to continue." }, 401),
    };
  }

  const valid = await safeEqual(provided, expected);
  if (!valid) {
    return {
      response: json(
        {
          ok: false,
          error:
            "Invalid dashboard access key. Use the ORDER_ADMIN_KEY configured in Cloudflare.",
        },
        401
      ),
    };
  }

  return { ok: true };
}

function requestTimeout(ms = 10000) {
  return typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(ms) : undefined;
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function fetchVerifiedPayment(config, orderRef) {
  try {
    const result = await cashfreeFetch(
      config,
      `/orders/${encodeURIComponent(orderRef)}/payments`,
      { signal: requestTimeout(8000) }
    );
    if (result.response.ok && Array.isArray(result.data)) {
      return (
        result.data.find((item) => String(item?.payment_status || "").toUpperCase() === "SUCCESS") ||
        result.data[0] ||
        null
      );
    }
  } catch (error) {
    console.error("Cashfree pending payment lookup failed:", orderRef, error && error.message);
  }
  return null;
}

async function syncOnePendingOrder(env, config, orderRef) {
  try {
    const { response, data } = await cashfreeFetch(
      config,
      `/orders/${encodeURIComponent(orderRef)}`,
      { signal: requestTimeout(10000) }
    );
    if (!response.ok) {
      return {
        orderRef,
        ok: false,
        error: cashfreeError(data, response).error || `Cashfree returned HTTP ${response.status}`,
      };
    }

    const orderStatus = String(data?.order_status || "").toUpperCase();
    if (orderStatus === "PAID") {
      const payment = await fetchVerifiedPayment(config, orderRef);
      const paymentId = String(payment?.cf_payment_id || "");
      const paymentStatus = String(payment?.payment_status || "SUCCESS");
      const paidAmount = toMoney(payment?.payment_amount ?? data?.order_amount);
      await markOrderPaid(env, {
        orderRef,
        paymentId,
        paymentStatus,
        paymentMethod: String(payment?.payment_group || ""),
        paidAmount,
        paidAt: String(payment?.payment_time || ""),
        orderStatus,
      });
      const email = await sendPaidOrderAlert(env, orderRef);
      return {
        orderRef,
        ok: true,
        status: "PAID",
        emailSent: Boolean(email.sent),
        emailSkipped: Boolean(email.skipped),
        emailError: email.error || "",
      };
    }

    const mapped = mapCashfreeOrderStatus(orderStatus);
    await updateOrderStatus(env, {
      orderRef,
      status: mapped,
      paymentStatus: orderStatus,
    });
    return { orderRef, ok: true, status: mapped };
  } catch (error) {
    return {
      orderRef,
      ok: false,
      error: (error && error.message) || "Could not refresh this order with Cashfree.",
    };
  }
}

async function refreshPendingOrders(env, limit) {
  const config = cashfreeConfig(env);
  if (!config.configured) {
    return {
      response: json(
        {
          ok: false,
          unconfigured: true,
          error: "Cashfree is not configured in the Cloudflare Worker environment.",
        },
        503
      ),
    };
  }

  let pending;
  try {
    const data = await listPendingOrders(env, limit);
    pending = Array.isArray(data.orders) ? data.orders : [];
  } catch (error) {
    return {
      response: json(
        { ok: false, error: (error && error.message) || "Could not read pending orders." },
        502
      ),
    };
  }

  if (!pending.length) {
    return { result: { checked: 0, paid: 0, results: [] } };
  }

  // Keep the Cashfree calls bounded and parallel enough to feel quick on the dashboard.
  const queue = pending.slice();
  const results = [];
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
    while (queue.length) {
      const order = queue.shift();
      results.push(await syncOnePendingOrder(env, config, order.orderRef));
    }
  });
  await Promise.all(workers);

  results.sort((a, b) => String(b.orderRef).localeCompare(String(a.orderRef)));
  const paid = results.filter((item) => item.ok && item.status === "PAID").length;
  return { result: { checked: pending.length, paid, results } };
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  try {
    const data = await listOrders(env, 250);
    return json({
      ok: true,
      orders: Array.isArray(data.orders) ? data.orders : [],
      config: {
        emailConfigured: emailAlertsConfigured(env),
        notifyEmails: resolveNotifyEmails(env),
        fromEmail: resolveFromEmail(env),
        dashboardUrl: `${SITE_URL}/admin-orders.html`,
      },
    });
  } catch (error) {
    console.error("Order dashboard list failed:", error && error.message);
    return json(
      {
        ok: false,
        error: (error && error.message) || "Could not load stored orders.",
      },
      502
    );
  }
}

export async function onRequestPreviewGet({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const orderRef = String(url.searchParams.get("orderRef") || "").trim();
  const rawItem = String(url.searchParams.get("item") || "").trim();
  if (!isOrderRef(orderRef) || !/^\d{1,2}$/.test(rawItem)) {
    return json({ ok: false, error: "Invalid preview request." }, 400);
  }
  const itemIndex = Number(rawItem);

  try {
    const data = await getOrderPreview(env, orderRef, itemIndex);
    const preview = data && data.preview ? data.preview : null;
    if (!preview || !preview.data) {
      return json({ ok: false, error: "Preview not found." }, 404);
    }
    const mime = preview.mime === "image/png" ? "image/png" : preview.mime === "image/jpeg" ? "image/jpeg" : "";
    if (!mime) return json({ ok: false, error: "Preview type is not supported." }, 415);
    const bytes = base64ToBytes(String(preview.data));
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Length": String(bytes.length),
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  } catch (error) {
    const message = (error && error.message) || "Could not load the preview image.";
    const status = /not found/i.test(message) ? 404 : 502;
    return json({ ok: false, error: message }, status);
  }
}

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON request body." }, 400);
  }

  const action = String(body && body.action ? body.action : "").trim();

  if (action === "refresh-pending") {
    const rawLimit = Number(body.limit);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(25, Math.trunc(rawLimit))) : 10;
    const refreshed = await refreshPendingOrders(env, limit);
    if (refreshed.response) return refreshed.response;
    return json({ ok: true, ...refreshed.result });
  }

  const orderRef = String(body && body.orderRef ? body.orderRef : "").trim();

  if (action === "mark-fulfilled") {
    if (!isOrderRef(orderRef)) {
      return json({ ok: false, error: "Invalid order reference." }, 400);
    }
    try {
      const data = await setOrderFulfilled(env, orderRef, Boolean(body.fulfilled));
      return json({ ok: true, order: data.order });
    } catch (error) {
      const message = (error && error.message) || "Could not update fulfillment status.";
      const status = /not found/i.test(message)
        ? 404
        : /only paid orders/i.test(message)
          ? 400
          : 502;
      return json({ ok: false, error: message }, status);
    }
  }

  if (action === "resend-email") {
    if (!isOrderRef(orderRef)) {
      return json({ ok: false, error: "Invalid order reference." }, 400);
    }
    const result = await sendPaidOrderAlert(env, orderRef, { force: true });
    if (result.ok && result.sent) {
      return json({
        ok: true,
        sent: true,
        message: "Email alert sent to both notification addresses.",
      });
    }
    const message = result.error || "Email alert was not sent.";
    const status = /not found/i.test(message)
      ? 404
      : /only paid orders/i.test(message)
        ? 400
        : 502;
    return json({ ok: false, sent: false, error: message }, status);
  }

  return json({ ok: false, error: "Unknown dashboard action." }, 400);
}
