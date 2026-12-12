# Cashfree Payment Setup

The checkout now uses **Cashfree Payment Gateway** by default. The cart, 50% advance option, and WhatsApp confirmation flow are unchanged.

Cashfree orders are created on the server by the Cloudflare Worker. The browser only receives a short-lived `payment_session_id`; the secret key is never sent to the browser.

## 1. Get the Cashfree credentials

Open the Cashfree Merchant Dashboard:

- **Sandbox:** Payment Gateway → Developers → API Keys
- **Production:** switch the dashboard to **Live**, then Payment Gateway → Developers → API Keys

You need:

| Variable | Where to find it |
| --- | --- |
| `CASHFREE_APP_ID` | App ID / Client ID (starts with `TEST` in sandbox) |
| `CASHFREE_SECRET_KEY` | Secret Key (starts with `cfsk_` in sandbox) |
| `CASHFREE_ENV` | `sandbox` while testing, `production` when live |
| `CASHFREE_API_VERSION` | Optional. Defaults to `2023-08-01` |

**Never commit the secret key.** Do not put it in `js/config.js`, HTML, or any file tracked by git.

`.dev.vars` is only for local `wrangler dev`. Cloudflare Workers do **not** read it, so the
credentials also have to be added to the deployed Worker (or to the Pages project if you deploy
it as a Pages project).

## 2. Add the credentials to Cloudflare

This project deploys as a Cloudflare Worker with static assets.

```powershell
npx wrangler secret put CASHFREE_APP_ID
npx wrangler secret put CASHFREE_SECRET_KEY
npx wrangler secret put CASHFREE_ENV
```

For `CASHFREE_ENV`, enter `sandbox` for testing or `production` for live payments.

If you prefer the dashboard, open **Workers & Pages → neonix → Settings → Variables and Secrets** and add the same variables as encrypted secrets.

## 3. Local development

Create a `.dev.vars` file in the project root:

```dotenv
CASHFREE_APP_ID="your-app-id"
CASHFREE_SECRET_KEY="your-secret-key"
CASHFREE_ENV="sandbox"
CASHFREE_API_VERSION="2023-08-01"
```

`.dev.vars` is excluded by `.gitignore` and `.assetsignore`, so it is neither committed nor served as a static file.

Run the site locally:

```powershell
npx wrangler dev
```

The checkout will call `/api/create-payment` and `/api/verify-payment` on the local Worker.

## 4. Whitelist the site in Cashfree

In the Cashfree dashboard, add every origin that will open checkout:

- `https://neon.signageworks.in` (production)
- `http://localhost:8787` (local `wrangler dev`)

The exact menu name varies by dashboard version, but it is under **Payment Gateway → Payment Methods / Domains / Allowed Domains**. If the domain is not whitelisted, Cashfree checkout will not open.

## 5. Configure the webhook

In Cashfree Dashboard → Payment Gateway → Webhooks:

- **URL:** `https://neon.signageworks.in/api/cashfree-webhook`
- **Events:** payment success and payment failure (at minimum)
- **Signature secret:** use the same `CASHFREE_SECRET_KEY`

The endpoint verifies the `x-webhook-signature` header against the raw request body and the `x-webhook-timestamp` header. Valid events are acknowledged with HTTP 200 and logged in Cloudflare Workers Logs. This project has no order database, so the webhook is for monitoring and alerting; the checkout page confirms payment through `/api/verify-payment`.

## 6. Test the flow (sandbox)

1. Set `CASHFREE_ENV=sandbox`.
2. Add a product to the cart and open `checkout.html`.
3. Fill in the delivery details.
4. Choose **Pay 100% Online** or **50% Advance Online**.
5. Complete the Cashfree sandbox checkout with a test payment method.
6. You should return to `checkout.html?status=cashfree_return&order_id=...`.
7. The success screen must appear only after `/api/verify-payment` confirms `order_status === "PAID"`.
8. Test cancelling or failing the payment. The page should show a pending/failed state, keep the cart, and offer the WhatsApp fallback.

Useful checks:

```powershell
npx wrangler tail
```

Look for `Cashfree webhook:` log entries and any Cashfree API errors.

## 7. Go live

1. Generate live API keys in the Cashfree dashboard.
2. Update the Cloudflare secrets:
   ```powershell
   npx wrangler secret put CASHFREE_APP_ID
   npx wrangler secret put CASHFREE_SECRET_KEY
   npx wrangler secret put CASHFREE_ENV
   ```
   Set `CASHFREE_ENV` to `production`.
3. Whitelist `https://neon.signageworks.in` in the live dashboard.
4. Point the webhook URL at the live domain and use the live secret key.
5. Deploy:
   ```powershell
   npx wrangler deploy
   ```
6. Place one small live order and verify the success screen, webhook log, and WhatsApp message before announcing the change.

## Flow summary

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/create-payment` | `POST` | Creates a Cashfree order and returns `payment_session_id` |
| `/api/verify-payment` | `GET` | Fetches the order directly from Cashfree and reports `PAID` only when confirmed |
| `/api/cashfree-webhook` | `POST` | Verifies Cashfree webhook signatures and logs events |

## Security notes

- The secret key is used only inside the Worker.
- The browser never decides that a payment succeeded. Success requires Cashfree's `order_status === "PAID"` from the server.
- The project has no database. The pending order is stored in `sessionStorage` only so the return page can show the right summary. Do not treat browser data as proof of payment.
- The order amount is supplied by the client because the cart is client-side. Before fabrication, confirm the Cashfree order reference and amount against the order the customer sends on WhatsApp.
- If a secret key is ever pasted into chat, a ticket, or a screenshot, rotate it in the Cashfree dashboard and update the Cloudflare secret.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `501` / “Cashfree is not configured” | `CASHFREE_APP_ID` or `CASHFREE_SECRET_KEY` is missing in the Worker environment |
| `401 Invalid webhook signature` | Wrong secret key, modified raw body, or a timestamp older than 10 minutes |
| Checkout does not open | Domain not whitelisted, sandbox/live mode mismatch, or the SDK was blocked |
| `payment_session_id` expired | Create a new order; sessions are short-lived |
| Payment succeeded but page says pending | Cashfree may still be processing; use **Check Payment Status** or check `wrangler tail` |
