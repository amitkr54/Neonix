/**
 * Shared Cashfree Payment Gateway helpers.
 *
 * Required Cloudflare Worker environment variables:
 *   CASHFREE_APP_ID       - Cashfree client ID / app ID
 *   CASHFREE_SECRET_KEY   - Cashfree client secret key
 *   CASHFREE_ENV          - "sandbox" (default) or "production"
 *   CASHFREE_API_VERSION  - optional, defaults to 2023-08-01
 *
 * Never expose the secret key to the browser.
 */

export const DEFAULT_API_VERSION = "2023-08-01";

export function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export function cashfreeConfig(env) {
  const appId = String(env.CASHFREE_APP_ID || "").trim();
  const secret = String(env.CASHFREE_SECRET_KEY || "").trim();
  const production = String(env.CASHFREE_ENV || "sandbox").trim().toLowerCase() === "production";
  const apiVersion = String(env.CASHFREE_API_VERSION || DEFAULT_API_VERSION).trim() || DEFAULT_API_VERSION;

  return {
    appId,
    secret,
    mode: production ? "production" : "sandbox",
    apiBase: production ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg",
    apiVersion,
    configured: Boolean(appId && secret),
  };
}

export function cashfreeHeaders(config) {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "x-client-id": config.appId,
    "x-client-secret": config.secret,
    "x-api-version": config.apiVersion,
  };
}

export async function cashfreeFetch(config, path, init = {}) {
  const response = await fetch(config.apiBase + path, {
    ...init,
    headers: { ...cashfreeHeaders(config), ...(init.headers || {}) },
  });

  const raw = await response.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { message: raw };
  }

  return { response, data };
}

/** Cashfree expects a 10-digit Indian mobile number. */
export function cleanPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/** Cashfree order IDs allow only letters, numbers, underscores and hyphens. */
export function safeOrderId(value) {
  const id = String(value || "").trim();
  return /^[A-Za-z0-9_-]{3,45}$/.test(id) ? id : "";
}

export function newOrderId() {
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(36).replace(/[^a-z0-9]/gi, "");

  return `NX-${Date.now().toString(36).toUpperCase()}-${String(random).slice(0, 8).toUpperCase()}`;
}

export function cashfreeError(data, response) {
  return {
    error: String(data?.message || data?.error || `Cashfree returned HTTP ${response.status}`),
    code: String(data?.code || ""),
  };
}
