/**
 * Cloudflare Pages Function: /api/create-payment
 * Creates a Slice Payment Gateway order server-side using secret env vars:
 *   - SLICE_API_URL      (e.g. https://api.slice.bank.in/v1/payments/collect)
 *   - SLICE_API_KEY      (Bearer token from Slice Merchant Portal)
 *   - SLICE_MERCHANT_ID  (optional, if required by your Slice account)
 */
export async function onRequestPost(context) {
  const { request, env } = context;

  const json = (body, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });

  if (!env.SLICE_API_URL || !env.SLICE_API_KEY) {
    return json(
      {
        ok: false,
        unconfigured: true,
        error: "SLICE_API_URL and SLICE_API_KEY are not configured in Cloudflare Pages environment variables.",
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

  const amount = Number(payload.amount);
  const orderRef = String(payload.orderRef || "NX-" + Date.now().toString().slice(-6));
  const customer = payload.customer || {};

  if (!amount || amount <= 0 || !customer.name || !customer.phone) {
    return json({ ok: false, error: "Missing required order amount or customer details." }, 400);
  }

  const origin = new URL(request.url).origin;
  const redirectUrl = `${origin}/checkout.html?status=paid&ref=${encodeURIComponent(orderRef)}`;

  const sliceBody = {
    order_id: orderRef,
    amount: Number(amount.toFixed(2)),
    currency: "INR",
    customer: {
      name: String(customer.name),
      email: String(customer.email || ""),
      phone: String(customer.phone),
    },
    redirect_url: redirectUrl,
    ...(env.SLICE_MERCHANT_ID ? { merchant_id: env.SLICE_MERCHANT_ID } : {}),
  };

  try {
    const upstream = await fetch(env.SLICE_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.SLICE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sliceBody),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return json(
        {
          ok: false,
          error: data.message || data.error || `Slice API returned ${upstream.status}`,
        },
        upstream.status
      );
    }

    const checkoutUrl =
      data.payment_url ||
      data.checkout_url ||
      data.redirect_url ||
      (data.data && (data.data.payment_url || data.data.checkout_url || data.data.redirect_url));

    return json({ ok: true, orderRef, checkoutUrl, data });
  } catch (err) {
    return json({ ok: false, error: err && err.message ? err.message : "Failed to reach Slice API." }, 502);
  }
}
