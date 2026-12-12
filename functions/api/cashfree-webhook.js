/**
 * Cloudflare Worker API: POST /api/cashfree-webhook
 *
 * Cashfree server-to-server payment notifications. The signature is verified
 * against the raw request body before the event is accepted. This project has
 * no order database, so verified events are logged for Cloudflare Workers Logs
 * and acknowledged with HTTP 200.
 *
 * Cashfree signature format:
 *   Base64(HMAC-SHA256(x-webhook-timestamp + rawBody, CASHFREE_SECRET_KEY))
 */
import { cashfreeConfig, json } from "../_lib/cashfree.js";

const WEBHOOK_TOLERANCE_MS = 10 * 60 * 1000;

function base64ToBytes(value) {
  const binary = atob(String(value || "").trim());
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function onRequestPost({ request, env }) {
  const config = cashfreeConfig(env);

  if (!config.configured) {
    return json({ ok: false, error: "Cashfree is not configured." }, 501);
  }

  const signature = request.headers.get("x-webhook-signature") || "";
  const timestamp = request.headers.get("x-webhook-timestamp") || "";

  if (!signature || !timestamp) {
    return json({ ok: false, error: "Missing webhook signature headers." }, 400);
  }

  const timestampMs = Number(timestamp);
  if (!Number.isFinite(timestampMs) || Math.abs(Date.now() - timestampMs) > WEBHOOK_TOLERANCE_MS) {
    return json({ ok: false, error: "Stale or invalid webhook timestamp." }, 401);
  }

  const rawBody = await request.text();
  let valid = false;

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(config.secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64ToBytes(signature),
      new TextEncoder().encode(timestamp + rawBody)
    );
  } catch (error) {
    console.error("Cashfree webhook signature check failed:", error);
    valid = false;
  }

  if (!valid) {
    return json({ ok: false, error: "Invalid webhook signature." }, 401);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  const orderId = event?.data?.order?.order_id || event?.data?.payment?.order_id || "";
  const paymentId = event?.data?.payment?.cf_payment_id || "";
  const paymentStatus = event?.data?.payment?.payment_status || "";
  const paymentAmount = event?.data?.payment?.payment_amount;

  console.log(
    "Cashfree webhook:",
    JSON.stringify({
      type: String(event?.type || ""),
      orderId: String(orderId),
      paymentId: String(paymentId),
      paymentStatus: String(paymentStatus),
      paymentAmount: paymentAmount == null ? null : Number(paymentAmount),
    })
  );

  return json({ ok: true });
}
