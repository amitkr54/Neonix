# Checkout Orders, Email Alerts & Dashboard

Checkout orders are now saved server-side and can be viewed in a private dashboard. When Cashfree confirms a payment, the Worker updates the order and sends an email alert with the complete fulfillment details.

## What gets saved

At checkout, before the customer pays Cashfree, `/api/create-payment` saves a pending order snapshot:

- Order reference
- Customer name, 10-digit phone, email, full delivery address, PIN code and optional map pin
- Every cart item: name, size, colour, custom text, quantity, price and product page link
- Customer design preview image (JPEG/PNG, capped size) for custom designer and custom text package orders, saved in a separate `order_previews` table so order lists stay small
- Custom designer factory PDF (1:1 mm vector cutting file with CUT + NEON layers, capped size), saved separately in `order_pdfs` so production gets it automatically
- Order total, payment option (100% online or 50% advance) and amount payable

When Cashfree confirms `PAID` (via browser return to `/api/verify-payment`, the Cashfree webhook, or the dashboard **Refresh** check), the order is marked paid and the email alert is sent once to both addresses:

- `signageworksolution@gmail.com`
- `pankaj_thakur87@yahoo.com`

The paid-order info is stored in the `ORDERS` Durable Object (SQLite storage) configured in `wrangler.jsonc`. No manual database or KV namespace setup is required; the first deploy with the included `v1` migration creates it.

Custom neon previews are captured by the customer's browser and attached to the paid-order alert email (inline via `cid:` plus a downloadable attachment). For orders created in the Custom Neon Designer, the browser also generates the factory PDF automatically and the paid-order alert email attaches it as `neonix-<orderRef>-item-<n>-factory.pdf` (1:1 mm, CUT + NEON layers) alongside the preview image, including dashboard **Resend Email Alert**. The dashboard loads previews securely through the protected `/api/admin/order-preview` endpoint using the `Authorization: Bearer` header, so preview images and PDFs are never public or cached. Catalog product orders show their product reference image instead.

## Required Cloudflare settings

Add these in **Cloudflare Dashboard → Workers & Pages → neonix → Settings → Variables and Secrets**. Do not commit these values to git or paste secret keys into chat.

| Variable | Type | Purpose |
| --- | --- | --- |
| `ORDER_ADMIN_KEY` | Secret | Strong password for the orders dashboard. Dashboard/API stays locked without it. |
| `RESEND_API_KEY` | Secret | Resend API key for sending paid-order emails. Orders are still saved if this is missing, but email alerts will fail until it is added. |
| `ORDER_FROM_EMAIL` | Optional / plain text or secret | Sender shown in alert emails. Default: `Neonix Orders <orders@signageworks.in>`. Must be on a verified Resend domain. |
| `ORDER_NOTIFY_EMAILS` | Optional / plain text | Comma-separated recipient override. Defaults to both Neonix addresses above. |
| `RESEND_API_URL` | Optional / test only | Leave unset in production. Can point to a local mock during `wrangler dev` tests; defaults to `https://api.resend.com/emails`. |

You can generate a strong `ORDER_ADMIN_KEY` locally:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Or if using Wrangler locally:

```powershell
npx wrangler secret put ORDER_ADMIN_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put ORDER_FROM_EMAIL
```

For Workers Builds connected to GitHub, add the variables/secrets in the Cloudflare dashboard for the `neonix` Worker. Keep them in place across deploys.

## Set up Resend email alerts

1. Create a free account at <https://resend.com>.
2. Add and verify the domain `signageworks.in` under **Domains** by adding the DNS records Resend shows (SPF/DKIM).
3. Create an API key with sending permission.
4. Add the key as the `RESEND_API_KEY` Worker secret in Cloudflare.
5. Leave `ORDER_FROM_EMAIL` unset to use `Neonix Orders <orders@signageworks.in>` (after the domain is verified), or set another verified sender.

If you change the sender, `ORDER_FROM_EMAIL` must use a verified Resend domain. For example:

```text
Neonix Orders <orders@signageworks.in>
```

If email delivery fails, the order is still saved in the dashboard and the failure reason is shown on that order. You can fix the configuration and press **Resend Email Alert**.

## Configure the Cashfree webhook (recommended)

In Cashfree Dashboard → Payment Gateway → Webhooks:

- URL: `https://neon.signageworks.in/api/cashfree-webhook`
- Events: payment success and payment failure
- Signature secret: the same live `CASHFREE_SECRET_KEY` configured in the Cloudflare Worker

The webhook updates the order and triggers the email even if the customer closes the page after paying. If the webhook is not set up, returning to `checkout.html` still marks the order paid through `/api/verify-payment`, and the dashboard checks recent pending payments with Cashfree when you open it or press **Refresh**.

## Use the orders dashboard

Open:

**https://neon.signageworks.in/admin-orders.html**

Enter the `ORDER_ADMIN_KEY` you configured. The page is `noindex`, protected by the key, and the key is kept only in `sessionStorage` for that browser tab.

What the dashboard shows:

- **To fulfill** — paid orders that still need action (default view)
- **Payment pending** — started checkout but not paid yet, or abandoned sessions
- **Fulfilled** — orders you marked done
- **Expired / failed** — expired or terminated payment sessions
- Search by order reference, customer name, phone, email, item or custom text
- Full item customization details, customer design preview or product reference image, totals, paid amount, balance due on delivery, customer contact/WhatsApp links, delivery address and map pin
- **Mark as Fulfilled** / **Move back to To Fulfill**
- **Resend Email Alert**
- Automatic check of recent pending payments when the dashboard opens, plus a **Refresh** button

## Test checklist

1. Confirm Cloudflare has `ORDER_ADMIN_KEY` and `RESEND_API_KEY`.
2. Open `https://neon.signageworks.in/admin-orders.html` and sign in.
3. Check the banner says **Email alerts are on**.
4. Complete a ₹5 test order using the temporary test page (or a real order once live).
5. Confirm:
   - The order appears in **To fulfill** with all item/customer details.
   - Both email addresses receive the paid-order alert.
   - For a custom neon designer order, the customer preview image appears inline in the email, and the email attaches both the preview image and the factory PDF (`neonix-<orderRef>-item-<n>-factory.pdf`, 1:1 mm, CUT + NEON layers). The preview is also shown in the dashboard.
   - For a custom text package order, the customer preview image is attached and shown in the dashboard.
   - The dashboard shows **Email alert sent**.
   - **Mark as Fulfilled** moves it to **Fulfilled**.
6. If email did not arrive, check the order's error message and the Resend dashboard for delivery/domain status.

## Notes

- Orders are only saved after `create-payment` successfully creates the Cashfree order. If storage has a transient problem, checkout still continues and the error is logged in Cloudflare Workers Logs.
- Email alerts are deduplicated by the Durable Object, so browser verification plus webhook overlap will not send duplicate messages.
- Cashfree payment success is always authoritative: success/email status is based on Cashfree's `PAID` confirmation, never on the browser alone.
- Do not share the dashboard key. If it is exposed, rotate `ORDER_ADMIN_KEY` in Cloudflare.
